extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, EnvTestConfig, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    vec, IntoVal,
};
use std::{cell::RefCell, format, string::String, vec::Vec as StdVec};

const NOW: u64 = 1_800_000_000;
const DAY: u64 = 86_400;
const FAR: u64 = NOW + 3_650 * DAY;

struct World {
    env: Env,
    loops: LoopContractClient<'static>,
    asset: Address,
    /// Ids of the issued invoices. Tests refer to them by position.
    book: RefCell<StdVec<BytesN<32>>>,
}

impl World {
    fn new() -> Self {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        env.mock_all_auths();
        env.ledger().set_timestamp(NOW);
        // LOOP_WASM=path runs the same tests against the compiled contract.
        let id = match std::env::var("LOOP_WASM") {
            Ok(path) => env.register(std::fs::read(path).unwrap().as_slice(), ()),
            Err(_) => env.register(LoopContract, ()),
        };
        let loops = LoopContractClient::new(&env, &id);
        let asset = new_asset(&env);
        World {
            env,
            loops,
            asset,
            book: RefCell::default(),
        }
    }

    fn hash(&self) -> BytesN<32> {
        BytesN::from_array(&self.env, &[self.book.borrow().len() as u8; 32])
    }

    fn id(&self, n: u64) -> BytesN<32> {
        let unknown = || BytesN::from_array(&self.env, &[0xff; 32]);
        self.book
            .borrow()
            .get(n as usize)
            .cloned()
            .unwrap_or_else(unknown)
    }

    fn record(&self, id: BytesN<32>) -> u64 {
        self.book.borrow_mut().push(id);
        self.book.borrow().len() as u64 - 1
    }

    /// A firm that allows netting of whatever is already due.
    fn firm(&self) -> Address {
        let firm = Address::generate(&self.env);
        self.loops.allow(&firm, &self.asset, &0, &FAR);
        firm
    }

    fn propose(&self, debtor: &Address, creditor: &Address, amount: i128, due: u64) -> u64 {
        let id = self
            .loops
            .propose(creditor, debtor, &self.asset, &amount, &due, &self.hash());
        self.record(id)
    }

    /// An invoice confirmed by both sides.
    fn owes(&self, debtor: &Address, creditor: &Address, amount: i128, due: u64) -> u64 {
        let id = self.propose(debtor, creditor, amount, due);
        self.loops.accept(&self.id(id), &amount, &due);
        id
    }

    fn open(&self, id: u64) -> i128 {
        self.loops.invoice(&self.id(id)).open
    }

    fn net(&self, firm: &Address) -> i128 {
        let p = self.loops.position(firm, &self.asset);
        p.receivable - p.payable
    }

    /// Cafe owes the printer 1000, the printer owes the courier 980, the
    /// courier owes the cafe 970.
    fn cafe(&self) -> ([Address; 3], [u64; 3]) {
        let f = [self.firm(), self.firm(), self.firm()];
        let ids = [
            self.owes(&f[0], &f[1], 1000, NOW),
            self.owes(&f[1], &f[2], 980, NOW),
            self.owes(&f[2], &f[0], 970, NOW),
        ];
        (f, ids)
    }

    fn ids(&self, ids: &[u64]) -> Vec<BytesN<32>> {
        Vec::from_iter(&self.env, ids.iter().map(|n| self.id(*n)))
    }
}

fn new_asset(env: &Env) -> Address {
    env.register_stellar_asset_contract_v2(Address::generate(env))
        .address()
}

// ---- The story -----------------------------------------------------------

#[test]
fn cafe_loop_clears_2910_of_2950_without_money() {
    let w = World::new();
    let (f, ids) = w.cafe();
    assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
    assert_eq!(ids.map(|i| w.open(i)), [30, 10, 0]);
    assert_eq!(f.each_ref().map(|a| w.net(a)), [-30, 20, 10]);
    assert_eq!(w.loops.invoice(&w.id(ids[2])).status, Status::Closed);
    // Nobody ever held a token.
    for a in &f {
        assert_eq!(TokenClient::new(&w.env, &w.asset).balance(a), 0);
    }
}

#[test]
fn thirty_in_cash_closes_the_rest() {
    let w = World::new();
    let (f, ids) = w.cafe();
    w.loops.settle(&w.ids(&ids));
    StellarAssetClient::new(&w.env, &w.asset).mint(&f[0], &30);
    w.loops.pay(&w.id(ids[0]), &30);
    w.loops.pay(&w.id(ids[1]), &10);
    let balance = |a| TokenClient::new(&w.env, &w.asset).balance(a);
    assert_eq!(
        [balance(&f[0]), balance(&f[1]), balance(&f[2])],
        [0, 20, 10]
    );
    for (a, id) in f.iter().zip(ids) {
        assert_eq!(w.loops.position(a, &w.asset), Position::default());
        assert_eq!(w.loops.invoice(&w.id(id)).status, Status::Closed);
    }
}

#[test]
fn anyone_can_settle_without_a_single_signature() {
    let w = World::new();
    let (_, ids) = w.cafe();
    w.env.set_auths(&[]);
    assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
    assert!(w.env.auths().is_empty());
}

#[test]
fn any_starting_point_gives_the_same_result() {
    for shift in 0..3 {
        let w = World::new();
        let (_, mut ids) = w.cafe();
        let original = ids;
        ids.rotate_left(shift);
        assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
        assert_eq!(original.map(|i| w.open(i)), [30, 10, 0]);
    }
}

#[test]
fn two_firms_owing_each_other() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let ids = [w.owes(&a, &b, 500, NOW), w.owes(&b, &a, 200, NOW)];
    assert_eq!(w.loops.settle(&w.ids(&ids)), 200);
    assert_eq!(ids.map(|i| w.open(i)), [300, 0]);
}

// ---- Attacks on a loop ---------------------------------------------------

#[test]
fn settled_loop_cannot_be_settled_again() {
    let w = World::new();
    let (_, ids) = w.cafe();
    w.loops.settle(&w.ids(&ids));
    assert_eq!(
        w.loops.try_settle(&w.ids(&ids)),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(ids.map(|i| w.open(i)), [30, 10, 0]);
}

#[test]
fn unconfirmed_invoice_cannot_enter_a_loop() {
    let w = World::new();
    let f = [w.firm(), w.firm(), w.firm()];
    let ids = [
        w.owes(&f[0], &f[1], 1000, NOW),
        w.owes(&f[1], &f[2], 980, NOW),
        w.propose(&f[2], &f[0], 970, NOW),
    ];
    assert_eq!(
        w.loops.try_settle(&w.ids(&ids)),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(w.open(ids[0]), 1000);
}

#[test]
fn debtor_signature_covers_the_numbers() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let id = w.propose(&a, &b, 1000, NOW);
    assert_eq!(
        w.loops.try_accept(&w.id(id), &1100, &NOW),
        Err(Ok(Error::TermsMismatch))
    );
    assert_eq!(
        w.loops.try_accept(&w.id(id), &1000, &(NOW + 1)),
        Err(Ok(Error::TermsMismatch))
    );
    assert_eq!(w.net(&a), 0);
}

#[test]
fn wrong_shapes_are_rejected() {
    let w = World::new();
    let (f, [ab, bc, ca]) = w.cafe();
    let reject = |ids: &[u64], e| assert_eq!(w.loops.try_settle(&w.ids(ids)), Err(Ok(e)));
    reject(&[], Error::BadLoopLength);
    reject(&[ab], Error::BadLoopLength);
    reject(&[ab, bc], Error::LoopNotClosed);
    reject(&[ab, ca, bc], Error::LoopNotClosed);
    reject(&[ab, ab], Error::RepeatedFirm);
    reject(&[ab, bc, ca, ab, bc, ca], Error::RepeatedFirm);
    reject(&[ab, bc, 99], Error::InvoiceNotFound);
    // Two invoices of the same debtor cannot both be in one loop.
    let ab2 = w.owes(&f[0], &f[1], 5, NOW);
    reject(&[ab, bc, ca, ab2], Error::RepeatedFirm);
    assert_eq!([ab, bc, ca].map(|i| w.open(i)), [1000, 980, 970]);
}

#[test]
fn loop_length_limit() {
    let w = World::new();
    for (n, ok) in [(MAX_LOOP, true), (MAX_LOOP + 1, false)] {
        let f: StdVec<_> = (0..n as usize).map(|_| w.firm()).collect();
        let ids: StdVec<_> = (0..f.len())
            .map(|i| w.owes(&f[i], &f[(i + 1) % f.len()], 10, NOW))
            .collect();
        w.env.cost_estimate().budget().reset_unlimited();
        let result = w.loops.try_settle(&w.ids(&ids));
        assert_eq!(
            result,
            if ok {
                Ok(Ok(10))
            } else {
                Err(Ok(Error::BadLoopLength))
            }
        );
    }
}

#[test]
fn different_assets_never_net() {
    let w = World::new();
    let (f, [ab, bc, _]) = w.cafe();
    let other = new_asset(&w.env);
    for a in &f {
        w.loops.allow(a, &other, &0, &FAR);
    }
    let ca = w.record(w.loops.propose(&f[0], &f[2], &other, &970, &NOW, &w.hash()));
    w.loops.accept(&w.id(ca), &970, &NOW);
    assert_eq!(
        w.loops.try_settle(&w.ids(&[ab, bc, ca])),
        Err(Ok(Error::AssetMismatch))
    );
}

#[test]
fn disputed_invoice_is_frozen_until_the_same_side_lifts_it() {
    let w = World::new();
    let (f, ids) = w.cafe();
    assert_eq!(
        w.loops.try_dispute(&w.id(ids[0]), &f[2]),
        Err(Ok(Error::NotAParty))
    );
    w.loops.dispute(&w.id(ids[0]), &f[0]);
    assert_eq!(
        w.loops.try_settle(&w.ids(&ids)),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(
        w.loops.try_pay(&w.id(ids[0]), &1),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(
        w.loops.try_write_off(&w.id(ids[0]), &1),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(
        w.loops.try_lift_dispute(&w.id(ids[0]), &f[1]),
        Err(Ok(Error::NotTheDisputer))
    );
    w.loops.lift_dispute(&w.id(ids[0]), &f[0]);
    assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
}

// ---- Permission ----------------------------------------------------------

#[test]
fn every_firm_must_have_agreed() {
    for missing in 0..3 {
        let w = World::new();
        let (f, ids) = w.cafe();
        w.loops.revoke(&f[missing], &w.asset);
        assert_eq!(w.loops.consent(&f[missing], &w.asset), None);
        assert_eq!(w.loops.try_settle(&w.ids(&ids)), Err(Ok(Error::NoConsent)));
        assert_eq!(ids.map(|i| w.open(i)), [1000, 980, 970]);
    }
}

/// Netting for `length` seconds from `first`, again every `every` seconds.
fn days(first: u64, every: u64, length: u64) -> Schedule {
    Schedule {
        first,
        every,
        length,
    }
}

#[test]
fn nothing_is_netted_before_the_agreed_day() {
    let w = World::new();
    let (f, ids) = w.cafe();
    let monthly = days(NOW + 10 * DAY, 30 * DAY, DAY);
    for firm in &f {
        w.loops.allow_on(firm, &w.asset, &0, &FAR, &monthly);
    }
    let at = |time| {
        w.env.ledger().set_timestamp(time);
        w.loops.try_settle(&w.ids(&ids))
    };
    let first = NOW + 10 * DAY;
    for closed in [
        NOW,
        first - 1,
        first + DAY,
        first + 30 * DAY - 1,
        first + 31 * DAY,
    ] {
        assert_eq!(at(closed), Err(Ok(Error::NotClearingDay)));
        assert_eq!(ids.map(|i| w.open(i)), [1000, 980, 970]);
    }
    // The last second of the second month's day.
    assert_eq!(at(first + 31 * DAY - 1), Ok(Ok(970)));
}

#[test]
fn the_agreed_day_opens_on_the_second_and_comes_again() {
    let w = World::new();
    let (f, ids) = w.cafe();
    for firm in &f {
        w.loops
            .allow_on(firm, &w.asset, &0, &FAR, &days(NOW + 100, 1000, 10));
    }
    w.env.ledger().set_timestamp(NOW + 100);
    assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
    // New bills, and nobody signs a permission again.
    let more = [
        w.owes(&f[0], &f[1], 50, NOW),
        w.owes(&f[1], &f[2], 50, NOW),
        w.owes(&f[2], &f[0], 50, NOW),
    ];
    w.env.ledger().set_timestamp(NOW + 110);
    assert_eq!(
        w.loops.try_settle(&w.ids(&more)),
        Err(Ok(Error::NotClearingDay))
    );
    w.env.ledger().set_timestamp(NOW + 7100);
    assert_eq!(w.loops.settle(&w.ids(&more)), 50);
}

#[test]
fn one_firm_with_another_day_protects_only_its_own_loops() {
    let w = World::new();
    let (f, ids) = w.cafe();
    w.loops
        .allow_on(&f[1], &w.asset, &0, &FAR, &days(NOW + DAY, 0, DAY));
    assert_eq!(
        w.loops.try_settle(&w.ids(&ids)),
        Err(Ok(Error::NotClearingDay))
    );
    // The others agreed to any time.
    let back = w.owes(&f[0], &f[2], 70, NOW);
    assert_eq!(w.loops.settle(&w.ids(&[ids[2], back])), 70);
    // A new permission replaces the old one, with its days.
    w.loops.allow(&f[1], &w.asset, &0, &FAR);
    assert_eq!(
        w.loops.consent(&f[1], &w.asset).unwrap().schedule,
        Schedule::ANY_TIME
    );
    assert_eq!(w.loops.settle(&w.ids(&ids)), 900);
}

#[test]
fn a_day_without_repetition_comes_once() {
    let w = World::new();
    let (f, ids) = w.cafe();
    w.loops
        .allow_on(&f[0], &w.asset, &0, &FAR, &days(NOW + DAY, 0, DAY));
    w.env.ledger().set_timestamp(NOW + 2 * DAY);
    assert_eq!(
        w.loops.try_settle(&w.ids(&ids)),
        Err(Ok(Error::NotClearingDay))
    );
    w.env.ledger().set_timestamp(NOW + 2 * DAY - 1);
    assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
}

#[test]
fn days_that_make_no_sense_are_rejected() {
    let w = World::new();
    let firm = w.firm();
    let try_on = |s: Schedule, until: u64| w.loops.try_allow_on(&firm, &w.asset, &0, &until, &s);
    for bad in [
        days(NOW, DAY, 0),
        days(NOW, 0, 0),
        days(NOW, DAY, DAY + 1),
        days(NOW, DAY, DAY),
        days(NOW - DAY, 0, DAY),
        days(FAR, DAY, 1),
    ] {
        assert_eq!(try_on(bad, FAR), Err(Ok(Error::BadSchedule)));
    }
    // The permission of before is still there.
    assert_eq!(
        w.loops.consent(&firm, &w.asset).unwrap().schedule,
        Schedule::ANY_TIME
    );
    assert_eq!(
        try_on(days(NOW - DAY, DAY, 1), NOW),
        Err(Ok(Error::ConsentAlreadyExpired))
    );
    assert_eq!(try_on(days(NOW, DAY, DAY - 1), FAR), Ok(Ok(())));
    assert_eq!(try_on(days(NOW - DAY, 0, DAY + 1), FAR), Ok(Ok(())));
    assert_eq!(try_on(days(0, 0, u64::MAX), FAR), Ok(Ok(())));
}

/// The cafe with a clearing day from NOW + 100 to NOW + 110, every 1000
/// seconds. Every firm lets the contract pay up to `limit`, the cafe has $30.
fn cafe_that_pays_by_itself(limit: i128) -> (World, [Address; 3], [u64; 3]) {
    let w = World::new();
    let (f, ids) = w.cafe();
    for firm in &f {
        w.loops
            .allow_on(firm, &w.asset, &0, &FAR, &days(NOW + 100, 1000, 10));
        w.token().approve(firm, &w.loops.address, &limit, &1000);
    }
    StellarAssetClient::new(&w.env, &w.asset).mint(&f[0], &30);
    (w, f, ids)
}

impl World {
    fn token(&self) -> TokenClient<'static> {
        TokenClient::new(&self.env, &self.asset)
    }

    fn collect_at(&self, time: u64, ids: &[u64]) -> Result<(), Error> {
        self.env.ledger().set_timestamp(time);
        match self.loops.try_collect(&self.ids(ids)) {
            Ok(done) => {
                done.unwrap();
                Ok(())
            }
            Err(error) => Err(error.unwrap()),
        }
    }
}

#[test]
fn the_rest_is_paid_after_the_clearing_day_without_a_signature() {
    let (w, f, ids) = cafe_that_pays_by_itself(30);
    w.env.ledger().set_timestamp(NOW + 100);
    w.loops.settle(&w.ids(&ids));
    // The same $30 close both debts, in this order only. Nobody signs.
    w.env.set_auths(&[]);
    w.env.ledger().set_timestamp(NOW + 110);
    assert!(w.loops.try_collect(&w.ids(&[ids[1], ids[0]])).is_err());
    assert_eq!(w.collect_at(NOW + 110, &[ids[0], ids[1]]), Ok(()));
    assert_eq!(ids.map(|i| w.open(i)), [0, 0, 0]);
    assert_eq!(f.each_ref().map(|a| w.token().balance(a)), [0, 20, 10]);
    assert_eq!(w.token().balance(&w.loops.address), 0);
    // A second start changes nothing.
    assert_eq!(w.collect_at(NOW + 111, &ids[..1]), Err(Error::WrongStatus));
}

#[test]
fn nothing_is_collected_before_the_clearing_day_is_over() {
    let (w, _, ids) = cafe_that_pays_by_itself(5000);
    for early in [NOW, NOW + 99, NOW + 100, NOW + 109] {
        assert_eq!(w.collect_at(early, &ids[..1]), Err(Error::NotPaymentDay));
    }
    // Not on the next clearing day either, but between the two.
    w.env.ledger().set_timestamp(NOW + 100);
    w.loops.settle(&w.ids(&ids));
    for closed in [NOW + 1100, NOW + 1109] {
        assert_eq!(w.collect_at(closed, &ids[..1]), Err(Error::NotPaymentDay));
    }
    assert_eq!(w.collect_at(NOW + 1099, &ids[..1]), Ok(()));
}

#[test]
fn an_invoice_waits_for_its_date_and_for_the_clearing_day_after_it() {
    let (w, f, _) = cafe_that_pays_by_itself(5000);
    let on_the_last_second = w.owes(&f[0], &f[1], 3, NOW + 110);
    let later = w.owes(&f[0], &f[1], 4, NOW + 111);
    assert_eq!(w.collect_at(NOW + 110, &[on_the_last_second]), Ok(()));
    // Due now, but it has not had its chance to go away in a loop.
    for early in [NOW + 110, NOW + 111, NOW + 1109] {
        assert_eq!(w.collect_at(early, &[later]), Err(Error::NotPaymentDay));
    }
    assert_eq!(w.collect_at(NOW + 1110, &[later]), Ok(()));
}

#[test]
fn a_day_that_comes_once_is_enough_for_the_payment() {
    let w = World::new();
    let (f, ids) = w.cafe();
    w.loops
        .allow_on(&f[2], &w.asset, &0, &FAR, &days(NOW, 0, 10));
    w.token().approve(&f[2], &w.loops.address, &970, &1000);
    StellarAssetClient::new(&w.env, &w.asset).mint(&f[2], &970);
    assert_eq!(w.collect_at(NOW + 9, &ids[2..]), Err(Error::NotPaymentDay));
    assert_eq!(w.collect_at(NOW + 5000, &ids[2..]), Ok(()));
    // Firms without agreed days always pay by themselves.
    w.token().approve(&f[0], &w.loops.address, &1000, &1000);
    assert_eq!(
        w.collect_at(NOW + 5000, &ids[..1]),
        Err(Error::NotPaymentDay)
    );
    assert_eq!(
        w.loops.try_collect(&w.ids(&[])),
        Err(Ok(Error::BadLoopLength))
    );
}

#[test]
fn too_little_money_or_permission_leaves_the_debt() {
    // $29 allowed, or $30 allowed and only $29 there.
    for (limit, spent) in [(29, 0), (30, 1), (0, 0)] {
        let (w, f, ids) = cafe_that_pays_by_itself(limit);
        w.env.ledger().set_timestamp(NOW + 100);
        w.loops.settle(&w.ids(&ids));
        w.token().transfer(&f[0], &f[2], &spent);
        w.env.ledger().set_timestamp(NOW + 110);
        assert!(w.loops.try_collect(&w.ids(&ids[..2])).is_err());
        assert_eq!(ids.map(|i| w.open(i)), [30, 10, 0]);
        assert_eq!(w.token().balance(&f[0]), 30 - spent);
        assert_eq!(w.token().balance(&f[1]), 0);
    }
}

#[test]
fn taking_the_permission_back_stops_the_payment_too() {
    let (w, f, ids) = cafe_that_pays_by_itself(5000);
    w.env.ledger().set_timestamp(NOW + 100);
    w.loops.settle(&w.ids(&ids));
    w.loops.revoke(&f[0], &w.asset);
    assert_eq!(w.collect_at(NOW + 110, &ids[..1]), Err(Error::NoConsent));
    // Allowed again after the day: the debt first gets another clearing day.
    let until = NOW + 1200;
    w.loops
        .allow_on(&f[0], &w.asset, &0, &until, &days(NOW + 100, 1000, 10));
    assert_eq!(
        w.collect_at(NOW + 111, &ids[..1]),
        Err(Error::NotPaymentDay)
    );
    assert_eq!(w.collect_at(until, &ids[..1]), Err(Error::NoConsent));
    assert_eq!(w.collect_at(until - 1, &ids[..1]), Ok(()));
}

#[test]
fn a_debt_that_missed_the_day_waits_for_the_next_one() {
    let (w, f, ids) = cafe_that_pays_by_itself(5000);
    StellarAssetClient::new(&w.env, &w.asset).mint(&f[0], &5000);
    let at = |time| w.env.ledger().set_timestamp(time);
    // Confirmed on the first second of the day, one second later, and after it.
    at(NOW + 100);
    let in_time = w.owes(&f[0], &f[1], 1, NOW);
    at(NOW + 101);
    let late = w.owes(&f[0], &f[1], 2, NOW);
    at(NOW + 110);
    let too_late = w.owes(&f[0], &f[1], 3, NOW);
    assert_eq!(w.collect_at(NOW + 110, &[in_time]), Ok(()));
    for id in [late, too_late] {
        assert_eq!(w.collect_at(NOW + 1099, &[id]), Err(Error::NotPaymentDay));
    }
    // Whoever hides a bill behind a dispute on the day does not get paid sooner.
    at(NOW + 1100);
    w.loops.dispute(&w.id(ids[0]), &f[1]);
    at(NOW + 1110);
    w.loops.lift_dispute(&w.id(ids[0]), &f[1]);
    assert_eq!(
        w.collect_at(NOW + 1110, &ids[..1]),
        Err(Error::NotPaymentDay)
    );
    assert_eq!(w.collect_at(NOW + 1110, &[late, too_late]), Ok(()));
    assert_eq!(w.collect_at(NOW + 2110, &ids[..1]), Ok(()));
}

#[test]
fn a_day_in_the_past_does_not_count() {
    let w = World::new();
    let (f, ids) = w.cafe();
    w.token().approve(&f[0], &w.loops.address, &5000, &1000);
    StellarAssetClient::new(&w.env, &w.asset).mint(&f[0], &5000);
    w.loops
        .allow_on(&f[0], &w.asset, &0, &FAR, &days(NOW - 500, 1000, 10));
    assert_eq!(w.collect_at(NOW, &ids[..1]), Err(Error::NotPaymentDay));
    assert_eq!(
        w.collect_at(NOW + 509, &ids[..1]),
        Err(Error::NotPaymentDay)
    );
    assert_eq!(w.collect_at(NOW + 510, &ids[..1]), Ok(()));
}

#[test]
fn a_disputed_or_unconfirmed_invoice_is_never_collected() {
    let (w, f, ids) = cafe_that_pays_by_itself(5000);
    let proposal = w.propose(&f[0], &f[1], 5, NOW);
    w.loops.dispute(&w.id(ids[0]), &f[0]);
    for id in [proposal, ids[0]] {
        assert_eq!(w.collect_at(NOW + 110, &[id]), Err(Error::WrongStatus));
    }
    assert_eq!(w.token().balance(&f[0]), 30);
}

#[test]
fn permission_expires_on_the_second() {
    let w = World::new();
    let (f, ids) = w.cafe();
    assert_eq!(
        w.loops.try_allow(&f[1], &w.asset, &0, &NOW),
        Err(Ok(Error::ConsentAlreadyExpired))
    );
    w.loops.allow(&f[1], &w.asset, &0, &(NOW + 100));
    w.env.ledger().set_timestamp(NOW + 100);
    assert_eq!(w.loops.try_settle(&w.ids(&ids)), Err(Ok(Error::NoConsent)));
    w.env.ledger().set_timestamp(NOW + 99);
    assert_eq!(w.loops.settle(&w.ids(&ids)), 970);
}

/// The case raised in review: I am owed 10 000 today and owe 10 000 in half a
/// year. The balance is zero either way, but netting now takes my cash away.
#[test]
fn money_due_today_is_not_swapped_for_a_debt_due_in_half_a_year() {
    let w = World::new();
    let (me, partner) = (w.firm(), w.firm());
    let due_to_me = w.owes(&partner, &me, 10_000, NOW);
    let i_owe_later = w.owes(&me, &partner, 10_000, NOW + 180 * DAY);
    let ids = w.ids(&[due_to_me, i_owe_later]);
    assert_eq!(w.loops.try_settle(&ids), Err(Ok(Error::MaturityShift)));

    // One second short of what is needed is still a refusal.
    w.loops.allow(&me, &w.asset, &(180 * DAY - 1), &FAR);
    assert_eq!(w.loops.try_settle(&ids), Err(Ok(Error::MaturityShift)));

    // The firm may agree to it, and only its own permission matters.
    w.loops.allow(&me, &w.asset, &(180 * DAY), &FAR);
    assert_eq!(w.loops.settle(&ids), 10_000);
}

#[test]
fn everything_already_due_nets_without_any_shift() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let ids = [
        w.owes(&a, &b, 5, NOW - 90 * DAY),
        w.owes(&b, &a, 5, NOW + DAY),
    ];
    assert_eq!(
        w.loops.try_settle(&w.ids(&ids)),
        Err(Ok(Error::MaturityShift))
    );
    w.env.ledger().set_timestamp(NOW + DAY);
    assert_eq!(w.loops.settle(&w.ids(&ids)), 5);
}

// ---- Invoices ------------------------------------------------------------

#[test]
fn bad_invoices_are_rejected() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let propose = |c: &Address, d: &Address, n: i128| {
        w.loops.try_propose(c, d, &w.asset, &n, &NOW, &w.hash())
    };
    assert_eq!(propose(&a, &b, 0), Err(Ok(Error::AmountNotPositive)));
    assert_eq!(propose(&a, &b, -1), Err(Ok(Error::AmountNotPositive)));
    assert_eq!(propose(&a, &a, 1), Err(Ok(Error::SelfInvoice)));
}

#[test]
fn invoice_life_cycle() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let gone = w.propose(&a, &b, 10, NOW);
    w.loops.withdraw(&w.id(gone));
    assert_eq!(
        w.loops.try_accept(&w.id(gone), &10, &NOW),
        Err(Ok(Error::WrongStatus))
    );

    let id = w.owes(&a, &b, 10, NOW);
    assert_eq!(
        w.loops.try_accept(&w.id(id), &10, &NOW),
        Err(Ok(Error::WrongStatus))
    );
    assert_eq!(w.loops.try_withdraw(&w.id(id)), Err(Ok(Error::WrongStatus)));
    assert_eq!(
        w.loops.try_write_off(&w.id(id), &0),
        Err(Ok(Error::AmountNotPositive))
    );
    assert_eq!(
        w.loops.try_write_off(&w.id(id), &-1),
        Err(Ok(Error::AmountNotPositive))
    );
    assert_eq!(
        w.loops.try_write_off(&w.id(id), &11),
        Err(Ok(Error::AmountExceedsOpen))
    );
    w.loops.write_off(&w.id(id), &4);
    assert_eq!((w.open(id), w.net(&a), w.net(&b)), (6, -6, 6));
    assert_eq!(w.loops.invoice(&w.id(id)).amount, 10);
}

#[test]
fn failed_payment_leaves_the_debt() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let id = w.owes(&a, &b, 10, NOW);
    assert!(w.loops.try_pay(&w.id(id), &10).is_err());
    assert_eq!((w.open(id), w.net(&a)), (10, -10));
}

#[test]
fn reading_several_invoices() {
    let w = World::new();
    let (_, ids) = w.cafe();
    let page = w.loops.invoices(&w.ids(&[ids[2], ids[0]]));
    assert_eq!((page.len(), page.get_unchecked(0).amount), (2, 970));
    let many = w.ids(&[ids[0]; MAX_PAGE as usize + 1]);
    assert_eq!(w.loops.try_invoices(&many), Err(Ok(Error::PageTooLong)));
    assert_eq!(
        w.loops.try_invoices(&w.ids(&[99])),
        Err(Ok(Error::InvoiceNotFound))
    );
}

#[test]
fn one_document_is_registered_once() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let hash = BytesN::from_array(&w.env, &[1; 32]);
    let issue = |n: i128| w.loops.try_propose(&a, &b, &w.asset, &n, &NOW, &hash);
    let id = issue(10).unwrap().unwrap();
    assert_eq!(issue(10), Err(Ok(Error::DuplicateInvoice)));
    // Not even after the first one is paid off.
    w.loops.accept(&id, &10, &NOW);
    w.loops.write_off(&id, &10);
    assert_eq!(issue(10), Err(Ok(Error::DuplicateInvoice)));
    assert!(issue(11).is_ok());
}

/// Found on testnet: with ids from a shared counter, two firms issuing in the
/// same ledger got the same id and one of them failed. An id must not depend
/// on what others do.
#[test]
fn ids_do_not_depend_on_the_order_of_invoices() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    let other = LoopContractClient::new(&w.env, &w.env.register(LoopContract, ()));
    let issue = |c: &LoopContractClient, n: i128| c.propose(&a, &b, &w.asset, &n, &NOW, &w.hash());
    let (one, two) = (issue(&w.loops, 1), issue(&w.loops, 2));
    assert_eq!((issue(&other, 2), issue(&other, 1)), (two, one));
}

// ---- Signatures ----------------------------------------------------------

#[test]
fn each_action_needs_the_right_signature() {
    let w = World::new();
    let (creditor, debtor) = (w.firm(), w.firm());
    let proposed = w.propose(&debtor, &creditor, 10, NOW);
    let active = w.owes(&debtor, &creditor, 10, NOW);
    let disputed = w.owes(&debtor, &creditor, 10, NOW);
    w.loops.dispute(&w.id(disputed), &debtor);
    let env = &w.env;

    // For each action: the wrong signer signs exactly this call.
    let refused = |signer: &Address, name: &str, args: Vec<soroban_sdk::Val>| {
        let invoke = MockAuthInvoke {
            contract: &w.loops.address,
            fn_name: name,
            args: args.clone(),
            sub_invokes: &[],
        };
        env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &invoke,
        }]);
        let result = env.try_invoke_contract::<soroban_sdk::Val, soroban_sdk::Error>(
            &w.loops.address,
            &soroban_sdk::Symbol::new(env, name),
            args,
        );
        let error = result.expect_err(name).expect("host error");
        assert!(
            error.is_type(soroban_sdk::xdr::ScErrorType::Context)
                || error.is_type(soroban_sdk::xdr::ScErrorType::Auth),
            "{name}: {error:?}"
        );
    };
    let (a, h) = (&w.asset, w.hash());
    refused(
        &debtor,
        "propose",
        (&creditor, &debtor, a, 10i128, NOW, h).into_val(env),
    );
    refused(
        &creditor,
        "accept",
        (w.id(proposed), 10i128, NOW).into_val(env),
    );
    refused(&debtor, "withdraw", (w.id(proposed),).into_val(env));
    refused(&creditor, "dispute", (w.id(active), &debtor).into_val(env));
    refused(
        &creditor,
        "lift_dispute",
        (w.id(disputed), &debtor).into_val(env),
    );
    refused(&debtor, "write_off", (w.id(active), 10i128).into_val(env));
    refused(&creditor, "pay", (w.id(active), 10i128).into_val(env));
    refused(&creditor, "allow", (&debtor, a, 0u64, FAR).into_val(env));
    refused(&creditor, "revoke", (&debtor, a).into_val(env));
}

// ---- Batches -------------------------------------------------------------

#[test]
fn batch_is_all_or_nothing() {
    let w = World::new();
    let (_, first) = w.cafe();
    let (_, second) = w.cafe();
    let good = vec![&w.env, w.ids(&first), w.ids(&second)];
    let bad = vec![&w.env, w.ids(&first), w.ids(&second), w.ids(&first)];
    assert_eq!(w.loops.try_settle_batch(&bad), Err(Ok(Error::WrongStatus)));
    assert_eq!(first.map(|i| w.open(i)), [1000, 980, 970]);
    assert_eq!(w.loops.settle_batch(&good), vec![&w.env, 970, 970]);
    assert_eq!(
        w.loops.try_settle_batch(&vec![&w.env]),
        Err(Ok(Error::BadLoopLength))
    );
}

// ---- Random networks against an independent model -------------------------

struct Rng(u64);
impl Rng {
    fn below(&mut self, n: u64) -> u64 {
        // SplitMix64
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        (z ^ (z >> 31)) % n
    }
}

#[derive(Clone)]
struct Debt {
    from: usize,
    to: usize,
    open: i128,
    due: u64,
    active: bool,
}

/// What the contract should answer, written in a different way from the
/// contract: list every condition, then require all of them.
fn model_accepts(debts: &[Debt], shifts: &[Option<u64>], ids: &[u64]) -> bool {
    let d: StdVec<&Debt> = ids.iter().map(|i| &debts[*i as usize]).collect();
    let mut seen: StdVec<usize> = d.iter().map(|x| x.from).collect();
    seen.sort();
    seen.dedup();
    d.len() >= 2
        && seen.len() == d.len()
        && d.iter().all(|x| x.active && x.open > 0)
        && (0..d.len()).all(|i| {
            let (taken, freed) = (d[i], d[(i + 1) % d.len()]);
            taken.to == freed.from
                && shifts[freed.from].is_some_and(|s| {
                    let late = freed.due.max(NOW) as i128 - taken.due.max(NOW) as i128;
                    late <= s as i128
                })
        })
}

// Four tests instead of one, so that cargo runs them in parallel.
#[test]
fn random_networks_match_the_model_1() {
    random_networks(0..15);
}
#[test]
fn random_networks_match_the_model_2() {
    random_networks(15..30);
}
#[test]
fn random_networks_match_the_model_3() {
    random_networks(30..45);
}
#[test]
fn random_networks_match_the_model_4() {
    random_networks(45..60);
}

fn random_networks(seeds: core::ops::Range<u64>) {
    const FIRMS: usize = 5;
    let (mut accepted, mut refused) = (0, 0);
    for seed in seeds {
        let mut rng = Rng(seed);
        let w = World::new();
        w.env.cost_estimate().budget().reset_unlimited();
        let firms: StdVec<_> = (0..FIRMS).map(|_| w.firm()).collect();
        let mut shifts: StdVec<Option<u64>> = std::vec![Some(0); FIRMS];
        for (i, firm) in firms.iter().enumerate() {
            match rng.below(8) {
                0 => {
                    w.loops.revoke(firm, &w.asset);
                    shifts[i] = None;
                }
                1..=4 => {
                    let s = rng.below(40) * DAY;
                    w.loops.allow(firm, &w.asset, &s, &FAR);
                    shifts[i] = Some(s);
                }
                _ => {}
            }
        }
        let mut debts: StdVec<Debt> = StdVec::new();
        for _ in 0..45 {
            let from = rng.below(FIRMS as u64) as usize;
            let to = (from + 1 + rng.below(FIRMS as u64 - 1) as usize) % FIRMS;
            let open = 1 + rng.below(1000) as i128;
            let due = NOW - 20 * DAY + rng.below(5) * 10 * DAY;
            let active = rng.below(10) > 0;
            let id = w.propose(&firms[from], &firms[to], open, due);
            if active {
                w.loops.accept(&w.id(id), &open, &due);
            }
            debts.push(Debt {
                from,
                to,
                open,
                due,
                active,
            });
        }
        let nets: StdVec<i128> = firms.iter().map(|f| w.net(f)).collect();

        for _ in 0..60 {
            // Mostly walk along real debts so that many loops do close.
            let mut ids = std::vec![rng.below(debts.len() as u64)];
            let home = debts[ids[0] as usize].from;
            for _ in 0..1 + rng.below(4) {
                let at = debts[*ids.last().unwrap() as usize].to;
                if at == home && rng.below(10) > 0 {
                    break;
                }
                let next: StdVec<u64> = (0..debts.len() as u64)
                    .filter(|i| {
                        let d = &debts[*i as usize];
                        (d.from == at && d.open > 0) || rng.below(60) == 0
                    })
                    .collect();
                if !next.is_empty() {
                    ids.push(next[rng.below(next.len() as u64) as usize]);
                }
            }
            let expected = model_accepts(&debts, &shifts, &ids);
            let result = w.loops.try_settle(&w.ids(&ids));
            assert_eq!(
                matches!(result, Ok(Ok(_))),
                expected,
                "seed {seed} loop {ids:?}"
            );
            if expected {
                let cut = ids.iter().map(|i| debts[*i as usize].open).min().unwrap();
                assert_eq!(result, Ok(Ok(cut)));
                ids.iter().for_each(|i| debts[*i as usize].open -= cut);
                accepted += 1;
            } else {
                refused += 1;
            }
        }

        for (i, d) in debts.iter().enumerate() {
            assert_eq!(w.open(i as u64), d.open);
        }
        for (i, firm) in firms.iter().enumerate() {
            let sum = |pick: fn(&Debt) -> usize| -> i128 {
                debts
                    .iter()
                    .filter(|d| d.active && pick(d) == i)
                    .map(|d| d.open)
                    .sum()
            };
            let p = w.loops.position(firm, &w.asset);
            assert_eq!((p.receivable, p.payable), (sum(|d| d.to), sum(|d| d.from)));
            assert_eq!(p.receivable - p.payable, nets[i], "net position moved");
        }
    }
    std::println!("random loops: {accepted} accepted, {refused} refused");
    assert!(accepted > 50 && refused > 50);
}

// ---- Export for the independent checker in /check -------------------------

/// Runs the contract on the two examples of the independent checker and writes
/// what the contract did in the checker's format. Then:
/// `node check/check.mjs target/loop-check/cafe.json`
#[test]
fn export_runs_for_the_independent_checker() {
    let ring: StdVec<i128> = (0..30).map(|i| 1000 + 10 * i).collect();
    for (name, amounts, names, invoice_ids) in [
        (
            "cafe",
            std::vec![1000, 980, 970],
            ["Cafe", "Print", "Delivery"].map(String::from).to_vec(),
            ["AB", "BC", "CA"].map(String::from).to_vec(),
        ),
        (
            "ring30",
            ring,
            (0..30).map(|i| format!("F{i}")).collect(),
            (0..30).map(|i| format!("R{i}")).collect(),
        ),
    ] {
        let w = World::new();
        let n = amounts.len();
        let firms: StdVec<_> = (0..n).map(|_| w.firm()).collect();
        let ids: StdVec<u64> = (0..n)
            .map(|i| w.owes(&firms[i], &firms[(i + 1) % n], amounts[i], NOW))
            .collect();
        let row = |i: usize| {
            let inv = w.loops.invoice(&w.id(ids[i]));
            let who = |a: &Address| &names[firms.iter().position(|f| f == a).unwrap()];
            format!(
                r#"{{"id":"{}","debtor":"{}","creditor":"{}","asset":"DEMO_USD","eligible":true,"remaining":"{}"}}"#,
                invoice_ids[i],
                who(&inv.debtor),
                who(&inv.creditor),
                inv.open
            )
        };
        let rows = || (0..n).map(row).collect::<StdVec<_>>().join(",\n    ");
        let before = rows();
        let cut = w.loops.settle(&w.ids(&ids));
        let after = rows();
        let plan = invoice_ids
            .iter()
            .map(|id| format!(r#"{{"id":"{id}","reduceBy":"{cut}"}}"#))
            .collect::<StdVec<_>>()
            .join(",\n    ");
        let json = format!(
            "{{\n  \"before\": [\n    {before}\n  ],\n  \"plan\": [\n    {plan}\n  ],\n  \"after\": [\n    {after}\n  ],\n  \"principalTransfers\": []\n}}\n"
        );
        let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../target/loop-check");
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join(format!("{name}.json")), json).unwrap();
    }
}

/// Ten loops of three firms in one transaction: `web/batch30.json`. Writes the
/// result for the independent checker and prints the ledger footprint.
#[test]
fn export_batch_of_ten_loops() {
    let w = World::new();
    let firms: StdVec<_> = (0..30).map(|_| w.firm()).collect();
    let mut ids = StdVec::new();
    let mut loops = Vec::new(&w.env);
    for i in 0..10usize {
        let k = 100 + 10 * i as i128;
        let amounts = [1000 + 2 * k, 1000 + k, 1000];
        let group: StdVec<u64> = (0..3)
            .map(|j| {
                w.owes(
                    &firms[3 * i + j],
                    &firms[3 * i + (j + 1) % 3],
                    amounts[j],
                    NOW,
                )
            })
            .collect();
        loops.push_back(w.ids(&group));
        ids.extend(group);
    }
    let rows = || {
        let row = |(n, id): (usize, &u64)| {
            let inv = w.loops.invoice(&w.id(*id));
            let who = |a: &Address| firms.iter().position(|f| f == a).unwrap();
            format!(
                r#"{{"id":"B{n}","debtor":"F{}","creditor":"F{}","asset":"DEMO_USD","eligible":true,"remaining":"{}"}}"#,
                who(&inv.debtor),
                who(&inv.creditor),
                inv.open
            )
        };
        ids.iter()
            .enumerate()
            .map(row)
            .collect::<StdVec<_>>()
            .join(",")
    };
    let before = rows();
    let cuts = w.loops.settle_batch(&loops);
    let used = w.env.cost_estimate().resources();
    std::println!("batch of 10 loops, native estimate: {used:?}");
    assert_eq!(cuts.len(), 10);
    assert!(cuts.iter().all(|cut| cut == 1000));
    let after = rows();
    let plan: StdVec<_> = (0..30)
        .map(|n| {
            format!(
                r#"{{"id":"B{n}","reduceBy":"{}"}}"#,
                cuts.get(n / 3).unwrap()
            )
        })
        .collect();
    let plan = plan.join(",");
    let dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../../target/loop-check");
    std::fs::create_dir_all(&dir).unwrap();
    std::fs::write(
        dir.join("batch30.json"),
        format!(
            r#"{{"before":[{before}],"plan":[{plan}],"after":[{after}],"principalTransfers":[]}}"#
        ),
    )
    .unwrap();
}

// ---- Gaps found by the audit ---------------------------------------------

/// Without the status check in `dispute`, a creditor alone could turn its own
/// proposal into a confirmed debt: propose, dispute, lift.
#[test]
fn only_an_active_invoice_can_be_disputed() {
    let w = World::new();
    let (debtor, creditor) = (w.firm(), w.firm());
    let refuse = |id: u64| {
        for by in [&creditor, &debtor] {
            assert_eq!(
                w.loops.try_dispute(&w.id(id), by),
                Err(Ok(Error::WrongStatus))
            );
            assert_eq!(
                w.loops.try_lift_dispute(&w.id(id), by),
                Err(Ok(Error::WrongStatus))
            );
        }
    };
    let proposed = w.propose(&debtor, &creditor, 10, NOW);
    refuse(proposed);
    w.loops.withdraw(&w.id(proposed));
    refuse(proposed);
    let closed = w.owes(&debtor, &creditor, 10, NOW);
    w.loops.write_off(&w.id(closed), &10);
    refuse(closed);
}

#[test]
fn either_side_can_dispute_and_lifting_leaves_no_trace() {
    let w = World::new();
    let (debtor, creditor) = (w.firm(), w.firm());
    let id = w.owes(&debtor, &creditor, 10, NOW);
    let before = w.loops.invoice(&w.id(id));
    for by in [&creditor, &debtor] {
        w.loops.dispute(&w.id(id), by);
        assert_eq!(w.loops.invoice(&w.id(id)).disputed_by, Some(by.clone()));
        w.loops.lift_dispute(&w.id(id), by);
        assert_eq!(w.loops.invoice(&w.id(id)), before);
    }
}

#[test]
fn unlimited_shift_does_not_overflow() {
    let w = World::new();
    let (a, b) = (w.firm(), w.firm());
    w.loops.allow(&a, &w.asset, &u64::MAX, &u64::MAX);
    let ids = [w.owes(&b, &a, 5, NOW), w.owes(&a, &b, 5, NOW + DAY)];
    assert_eq!(w.loops.settle(&w.ids(&ids)), 5);
}

/// Every field of the terms changes the id.
#[test]
fn id_covers_all_six_terms() {
    let w = World::new();
    let (a, b, c) = (w.firm(), w.firm(), w.firm());
    let other = new_asset(&w.env);
    let h = |n| BytesN::from_array(&w.env, &[n; 32]);
    let p = |cr: &Address, de: &Address, asset: &Address, n: i128, due, hash| {
        w.loops.propose(cr, de, asset, &n, &due, &h(hash))
    };
    let ids = [
        p(&a, &b, &w.asset, 5, NOW, 1),
        p(&c, &b, &w.asset, 5, NOW, 1),
        p(&a, &c, &w.asset, 5, NOW, 1),
        p(&a, &b, &other, 5, NOW, 1),
        p(&a, &b, &w.asset, 6, NOW, 1),
        p(&a, &b, &w.asset, 5, NOW + 1, 1),
        p(&a, &b, &w.asset, 5, NOW, 2),
    ];
    for (i, x) in ids.iter().enumerate() {
        assert!(!ids[..i].contains(x));
    }
}

/// Events are the only list of invoices, and `netted` is the public record.
#[test]
fn events_say_what_happened() {
    use soroban_sdk::{testutils::Events as _, Event};
    let w = World::new();
    let at = &w.loops.address;
    let (_, ids) = w.cafe();
    let ids = w.ids(&ids);
    let last = |e: &dyn Fn(&Env, &Address) -> soroban_sdk::xdr::ContractEvent| {
        assert!(w.env.events().all().events().contains(&e(&w.env, at)));
    };
    w.loops.settle(&ids);
    last(&|e, a| {
        events::Netted {
            asset: w.asset.clone(),
            ids: ids.clone(),
            amount: 970,
        }
        .to_xdr(e, a)
    });
    let (creditor, debtor, asset, hash) = (w.firm(), w.firm(), w.asset.clone(), w.hash());
    let id = w.loops.propose(&creditor, &debtor, &asset, &7, &NOW, &hash);
    last(&|e, a| {
        events::Proposed {
            creditor: creditor.clone(),
            debtor: debtor.clone(),
            id: id.clone(),
            asset: asset.clone(),
            amount: 7,
            due: NOW,
            doc_hash: hash.clone(),
        }
        .to_xdr(e, a)
    });
    w.loops.accept(&id, &7, &NOW);
    StellarAssetClient::new(&w.env, &asset).mint(&debtor, &7);
    w.loops.pay(&id, &3);
    last(&|e, a| {
        events::Paid {
            id: id.clone(),
            amount: 3,
        }
        .to_xdr(e, a)
    });
    // The rest goes by itself, after a clearing day.
    w.loops
        .allow_on(&debtor, &asset, &0, &FAR, &days(NOW, 1000, 10));
    w.token().approve(&debtor, at, &4, &1000);
    w.env.ledger().set_timestamp(NOW + 10);
    w.loops.collect(&Vec::from_array(&w.env, [id.clone()]));
    last(&|e, a| {
        events::Paid {
            id: id.clone(),
            amount: 4,
        }
        .to_xdr(e, a)
    });
}

/// Entries are pushed to the longest life the network allows.
#[test]
fn entries_live_as_long_as_possible() {
    use soroban_sdk::testutils::storage::{Instance as _, Persistent as _};
    let w = World::new();
    w.env.ledger().with_mut(|l| {
        l.min_persistent_entry_ttl = 120_960; // Testnet
        l.max_entry_ttl = 3_110_400;
    });
    let (a, b) = (w.firm(), w.firm());
    let id = w.id(w.owes(&a, &b, 5, NOW));
    w.env.as_contract(&w.loops.address, || {
        let (s, max) = (w.env.storage(), w.env.storage().max_ttl());
        for key in [
            DataKey::Invoice(id),
            DataKey::Consent(a.clone(), w.asset.clone()),
            DataKey::Position(a.clone(), w.asset.clone()),
        ] {
            assert_eq!(s.persistent().get_ttl(&key), max);
        }
        assert_eq!(s.instance().get_ttl(), max);
    });
}
