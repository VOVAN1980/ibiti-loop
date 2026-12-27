extern crate std;

use super::*;
use ibiti_loop::{LoopContract, LoopContractClient};
use soroban_sdk::{
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    vec, IntoVal,
};

const NOW: u64 = 1_800_000_000;

struct World {
    env: Env,
    registry: LoopContractClient<'static>,
    finish: FinishContractClient<'static>,
    asset: Address,
    firms: std::vec::Vec<Address>,
}

/// Firms with cash, and permission to net for everybody.
fn world(cash: &[i128]) -> World {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().set_timestamp(NOW);
    let issuer = env.register_stellar_asset_contract_v2(Address::generate(&env));
    let w = World {
        registry: LoopContractClient::new(&env, &env.register(LoopContract, ())),
        finish: FinishContractClient::new(&env, &env.register(FinishContract, ())),
        asset: issuer.address(),
        firms: cash.iter().map(|_| Address::generate(&env)).collect(),
        env,
    };
    for (firm, sum) in w.firms.iter().zip(cash) {
        StellarAssetClient::new(&w.env, &w.asset).mint(firm, sum);
        w.registry.allow(firm, &w.asset, &0, &(NOW + 1000));
    }
    w
}

impl World {
    fn bill(&self, debtor: usize, creditor: usize, amount: i128) -> BytesN<32> {
        let doc = BytesN::from_array(&self.env, &[(debtor * 8 + creditor) as u8; 32]);
        let (from, to) = (&self.firms[debtor], &self.firms[creditor]);
        let id = self
            .registry
            .propose(to, from, &self.asset, &amount, &NOW, &doc);
        self.registry.accept(&id, &amount, &NOW);
        id
    }

    fn payment(&self, debtor: usize, id: &BytesN<32>, amount: i128) -> Payment {
        Payment {
            debtor: self.firms[debtor].clone(),
            id: id.clone(),
            amount,
        }
    }

    fn circle(&self, ids: &[&BytesN<32>], amount: i128) -> Vec<Netting> {
        let ids = Vec::from_iter(&self.env, ids.iter().map(|id| (*id).clone()));
        vec![&self.env, Netting { ids, amount }]
    }

    fn cash(&self) -> std::vec::Vec<i128> {
        let token = TokenClient::new(&self.env, &self.asset);
        self.firms.iter().map(|f| token.balance(f)).collect()
    }

    fn open(&self, ids: &[&BytesN<32>]) -> std::vec::Vec<i128> {
        ids.iter()
            .map(|id| self.registry.invoice(id).open)
            .collect()
    }
}

#[test]
fn anna_closes_everything_with_her_30_dollars() {
    let w = world(&[30, 0, 0]);
    let (a, b, c) = (w.bill(0, 1, 1000), w.bill(1, 2, 980), w.bill(2, 0, 970));
    let loops = w.circle(&[&a, &b, &c], 970);
    let payments = vec![&w.env, w.payment(0, &a, 30), w.payment(1, &b, 10)];
    w.finish.finish(&w.registry.address, &loops, &payments);
    // Only the two who pay signed, each once.
    let signed = w.env.auths();
    assert_eq!(signed.len(), 2);
    assert!(signed.iter().any(|(who, _)| *who == w.firms[0]));
    assert!(signed.iter().any(|(who, _)| *who == w.firms[1]));
    assert_eq!(w.open(&[&a, &b, &c]), [0, 0, 0]);
    assert_eq!(w.cash(), [0, 20, 10]);
}

#[test]
fn a_chain_without_any_loop() {
    let w = world(&[50, 0, 0]);
    let (a, b) = (w.bill(0, 1, 50), w.bill(1, 2, 30));
    let payments = vec![&w.env, w.payment(0, &a, 50), w.payment(1, &b, 30)];
    w.finish
        .finish(&w.registry.address, &vec![&w.env], &payments);
    assert_eq!(w.open(&[&a, &b]), [0, 0]);
    assert_eq!(w.cash(), [0, 20, 30]);
}

#[test]
fn one_debtor_with_two_payments_signs_once() {
    let w = world(&[100, 0, 0]);
    let (a, b) = (w.bill(0, 1, 60), w.bill(0, 2, 40));
    let payments = vec![&w.env, w.payment(0, &a, 60), w.payment(0, &b, 40)];
    w.finish
        .finish(&w.registry.address, &vec![&w.env], &payments);
    assert_eq!(w.env.auths().len(), 1);
    assert_eq!(w.cash(), [0, 60, 40]);
}

#[test]
fn one_dollar_short_and_nothing_happens() {
    let w = world(&[29, 0, 0]);
    let (a, b, c) = (w.bill(0, 1, 1000), w.bill(1, 2, 980), w.bill(2, 0, 970));
    let loops = w.circle(&[&a, &b, &c], 970);
    let payments = vec![&w.env, w.payment(0, &a, 30), w.payment(1, &b, 10)];
    assert!(w
        .finish
        .try_finish(&w.registry.address, &loops, &payments)
        .is_err());
    assert_eq!(w.open(&[&a, &b, &c]), [1000, 980, 970]);
    assert_eq!(w.cash(), [29, 0, 0]);
}

#[test]
fn a_loop_that_is_gone_stops_the_payments() {
    let w = world(&[30, 0, 0]);
    let (a, b, c) = (w.bill(0, 1, 1000), w.bill(1, 2, 980), w.bill(2, 0, 970));
    let loops = w.circle(&[&a, &b, &c], 970);
    w.registry.settle(&loops.get_unchecked(0).ids);
    let payments = vec![&w.env, w.payment(0, &a, 30)];
    assert!(w
        .finish
        .try_finish(&w.registry.address, &loops, &payments)
        .is_err());
    assert_eq!(w.cash(), [30, 0, 0]);
}

#[test]
fn a_bill_that_changed_after_signing_stops_everything() {
    let w = world(&[30, 0, 500]);
    let (a, b, c) = (w.bill(0, 1, 1000), w.bill(1, 2, 980), w.bill(2, 0, 970));
    let loops = w.circle(&[&a, &b, &c], 970);
    let payments = vec![&w.env, w.payment(0, &a, 30), w.payment(1, &b, 10)];
    w.registry.pay(&c, &500);
    let result = w.finish.try_finish(&w.registry.address, &loops, &payments);
    assert_eq!(result, Err(Ok(Error::AmountChanged)));
    assert_eq!(w.open(&[&a, &b, &c]), [1000, 980, 470]);
    assert_eq!(w.cash(), [530, 0, 0]);
}

/// Without `mock_all_auths`: only the listed firm has signed the listed plan.
fn sign(w: &World, who: usize, signed: &Vec<Payment>, id: &BytesN<32>, amount: i128, to: usize) {
    let none: Vec<Netting> = vec![&w.env];
    let transfer = MockAuthInvoke {
        contract: &w.asset,
        fn_name: "transfer",
        args: (&w.firms[who], &w.firms[to], amount).into_val(&w.env),
        sub_invokes: &[],
    };
    let pay = MockAuthInvoke {
        contract: &w.registry.address,
        fn_name: "pay",
        args: (id, amount).into_val(&w.env),
        sub_invokes: &[transfer],
    };
    w.env.mock_auths(&[MockAuth {
        address: &w.firms[who],
        invoke: &MockAuthInvoke {
            contract: &w.finish.address,
            fn_name: "finish",
            args: (&w.registry.address, &none, signed).into_val(&w.env),
            sub_invokes: &[pay],
        },
    }]);
}

#[test]
fn a_signature_is_good_for_its_own_plan_only() {
    let w = world(&[100, 0, 0]);
    let (a, b) = (w.bill(0, 1, 60), w.bill(0, 2, 40));
    let none: Vec<Netting> = vec![&w.env];
    let agreed = vec![&w.env, w.payment(0, &a, 60)];
    let more = vec![&w.env, w.payment(0, &a, 60), w.payment(0, &b, 40)];

    w.env.set_auths(&[]);
    assert!(w
        .finish
        .try_finish(&w.registry.address, &none, &agreed)
        .is_err());
    sign(&w, 0, &agreed, &a, 60, 1);
    assert!(w
        .finish
        .try_finish(&w.registry.address, &none, &more)
        .is_err());
    assert_eq!(w.cash(), [100, 0, 0]);
    sign(&w, 0, &agreed, &a, 60, 1);
    w.finish.finish(&w.registry.address, &none, &agreed);
    assert_eq!(w.cash(), [40, 60, 0]);
}

#[test]
fn nobody_can_name_another_payer() {
    let w = world(&[100, 0, 100]);
    let a = w.bill(0, 1, 60);
    // Firm 2 signs a plan in which firm 0's invoice is paid.
    let plan = vec![&w.env, w.payment(2, &a, 60)];
    sign(&w, 2, &plan, &a, 60, 1);
    assert!(w
        .finish
        .try_finish(&w.registry.address, &vec![&w.env], &plan)
        .is_err());
    assert_eq!(w.cash(), [100, 0, 100]);
}
