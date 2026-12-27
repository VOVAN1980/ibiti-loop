#![no_std]
//! # IBITI Finish
//!
//! Clearing loops makes debts small, but something is usually left to pay. This
//! contract does both in one transaction: it nets the loops in IBITI Loop, then
//! the debtors pay what is left, in the given order. If one payment fails, no
//! loop is netted and no money moves.
//!
//! One coin can close several debts: whoever is paid first can pay on with the
//! same money. So a group needs only as much cash as its members owe on balance.
//!
//! It stores nothing, never holds tokens and has no rights in IBITI Loop. A
//! debtor signs once, and the signature covers the whole plan: every payment and
//! the amount each loop must take off. If a bill has changed since, nothing happens.

#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, Address, BytesN, Env, Vec,
};

/// The part of IBITI Loop used here.
#[contractclient(name = "LoopClient")]
pub trait Loop {
    fn settle_batch(env: Env, loops: Vec<Vec<BytesN<32>>>) -> Vec<i128>;
    fn pay(env: Env, id: BytesN<32>, amount: i128);
}

/// Invoices of one loop, in order, and the amount it takes off each of them.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Netting {
    pub ids: Vec<BytesN<32>>,
    pub amount: i128,
}

/// `debtor` pays `amount` of invoice `id`, straight to its creditor.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Payment {
    pub debtor: Address,
    pub id: BytesN<32>,
    pub amount: i128,
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// A loop took off another amount than the one that was signed.
    AmountChanged = 1,
}

#[contract]
pub struct FinishContract;

#[contractimpl]
impl FinishContract {
    /// Nets `loops`, then makes `payments` one after another. Every debtor who
    /// pays signs once, nobody else signs. All or nothing.
    pub fn finish(
        env: Env,
        registry: Address,
        loops: Vec<Netting>,
        payments: Vec<Payment>,
    ) -> Result<(), Error> {
        let mut signed: Vec<Address> = Vec::new(&env);
        for payment in payments.iter() {
            if !signed.contains(&payment.debtor) {
                // The root of the debtor's one signature: all loops and all payments.
                payment.debtor.require_auth();
                signed.push_back(payment.debtor);
            }
        }
        let registry = LoopClient::new(&env, &registry);
        if !loops.is_empty() {
            let mut ids = Vec::new(&env);
            let mut expected = Vec::new(&env);
            for netting in loops.iter() {
                ids.push_back(netting.ids);
                expected.push_back(netting.amount);
            }
            if registry.settle_batch(&ids) != expected {
                return Err(Error::AmountChanged);
            }
        }
        for payment in payments.iter() {
            // IBITI Loop asks the invoice's own debtor, so a wrong name fails here.
            registry.pay(&payment.id, &payment.amount);
        }
        Ok(())
    }
}
