extern crate std;

use super::*;
use ibiti_loop::{LoopContract, LoopContractClient, Status};
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    vec,
};

const NOW: u64 = 1_800_000_000;
const ANY_TIME: Schedule = Schedule {
    first: 0,
    every: 0,
    length: u64::MAX,
};

struct World {
    env: Env,
    registry: LoopContractClient<'static>,
    round: RoundContractClient<'static>,
    asset: Address,
    firms: Vec<Address>,
}

fn world() -> World {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);
    World {
        registry: LoopContractClient::new(&env, &env.register(LoopContract, ())),
        round: RoundContractClient::new(&env, &env.register(RoundContract, ())),
        asset: Address::generate(&env),
        firms: Vec::from_iter(&env, (0..3).map(|_| Address::generate(&env))),
        env,
    }
}

fn bill(w: &World, debtor: u32, creditor: u32, amount: i128) -> Bill {
    let doc_hash = BytesN::from_array(&w.env, &[debtor as u8; 32]);
    Bill {
        debtor,
        creditor,
        amount,
        due: NOW,
        doc_hash,
    }
}

fn cafe(w: &World) -> Vec<Bill> {
    vec![
        &w.env,
        bill(w, 0, 1, 1000),
        bill(w, 1, 2, 980),
        bill(w, 2, 0, 970),
    ]
}

#[test]
fn one_signature_per_firm_and_the_loop_is_ready() {
    let w = world();
    let ids = w.round.open(
        &w.registry.address,
        &w.asset,
        &(NOW + 1),
        &ANY_TIME,
        &w.firms,
        &cafe(&w),
    );
    let signed = w.env.auths();
    assert_eq!(signed.len(), 3);
    for firm in w.firms.iter() {
        assert_eq!(signed.iter().filter(|(who, _)| *who == firm).count(), 1);
    }
    assert_eq!(w.registry.settle(&ids), 970);
    let open: std::vec::Vec<_> = w.registry.invoices(&ids).iter().map(|i| i.open).collect();
    assert_eq!(open, [30, 10, 0]);
}

#[test]
fn a_firm_that_did_not_sign_stops_the_round() {
    let w = world();
    w.env.set_auths(&[]);
    let result = w.round.try_open(
        &w.registry.address,
        &w.asset,
        &(NOW + 1),
        &ANY_TIME,
        &w.firms,
        &cafe(&w),
    );
    assert!(result.is_err());
    assert_eq!(
        w.registry.consent(&w.firms.get_unchecked(0), &w.asset),
        None
    );
}

#[test]
fn unknown_firm_undoes_everything() {
    let w = world();
    let mut bills = cafe(&w);
    bills.push_back(bill(&w, 0, 3, 5));
    let result = w.round.try_open(
        &w.registry.address,
        &w.asset,
        &(NOW + 1),
        &ANY_TIME,
        &w.firms,
        &bills,
    );
    assert_eq!(result, Err(Ok(Error::UnknownFirm)));
    assert_eq!(
        w.registry.consent(&w.firms.get_unchecked(0), &w.asset),
        None
    );
}

#[test]
fn the_same_round_cannot_be_opened_twice() {
    let w = world();
    let open = || {
        w.round.try_open(
            &w.registry.address,
            &w.asset,
            &(NOW + 1),
            &ANY_TIME,
            &w.firms,
            &cafe(&w),
        )
    };
    let ids = open().unwrap().unwrap();
    assert!(open().is_err());
    assert_eq!(
        w.registry.invoice(&ids.get_unchecked(0)).status,
        Status::Active
    );
}

#[test]
fn a_round_with_an_agreed_day_waits_for_it() {
    let w = world();
    let day = Schedule {
        first: NOW + 60,
        every: 600,
        length: 60,
    };
    let ids = w.round.open(
        &w.registry.address,
        &w.asset,
        &(NOW + 3600),
        &day,
        &w.firms,
        &cafe(&w),
    );
    assert_eq!(
        w.registry.try_settle(&ids),
        Err(Ok(ibiti_loop::Error::NotClearingDay))
    );
    w.env.ledger().set_timestamp(NOW + 60);
    assert_eq!(w.registry.settle(&ids), 970);
}
