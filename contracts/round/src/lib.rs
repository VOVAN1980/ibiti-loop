#![no_std]
//! # IBITI Round
//!
//! Without help, three firms need nine transactions before their loop can be
//! netted: each allows netting, issues an invoice and accepts one. This
//! contract does it in one transaction that every firm signs once.
//!
//! It stores nothing, has no rights in IBITI Loop and cannot act for a firm:
//! each firm's signature covers the full list of invoices.

#[cfg(test)]
mod test;

use soroban_sdk::{
    contract, contractclient, contracterror, contractimpl, contracttype, Address, BytesN, Env, Vec,
};

/// The part of IBITI Loop used here.
#[contractclient(name = "LoopClient")]
pub trait Loop {
    fn allow_on(
        env: Env,
        firm: Address,
        asset: Address,
        max_shift: u64,
        expires_at: u64,
        schedule: Schedule,
    );
    fn propose(
        env: Env,
        creditor: Address,
        debtor: Address,
        asset: Address,
        amount: i128,
        due: u64,
        doc_hash: BytesN<32>,
    ) -> BytesN<32>;
    fn accept(env: Env, id: BytesN<32>, amount: i128, due: u64);
}

/// The agreed clearing days, as in IBITI Loop.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Schedule {
    pub first: u64,
    pub every: u64,
    pub length: u64,
}

/// One invoice. `debtor` and `creditor` are positions in the list of firms.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Bill {
    pub debtor: u32,
    pub creditor: u32,
    pub amount: i128,
    pub due: u64,
    pub doc_hash: BytesN<32>,
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    /// A bill names a firm that is not in the list.
    UnknownFirm = 1,
}

#[contract]
pub struct RoundContract;

#[contractimpl]
impl RoundContract {
    /// Every firm allows netting in `asset` until `expires_at`, without any
    /// maturity shift, on the days of `schedule`, and all bills are issued and accepted. Returns the
    /// invoice ids in the order of `bills`. All or nothing.
    pub fn open(
        env: Env,
        registry: Address,
        asset: Address,
        expires_at: u64,
        schedule: Schedule,
        firms: Vec<Address>,
        bills: Vec<Bill>,
    ) -> Result<Vec<BytesN<32>>, Error> {
        let registry = LoopClient::new(&env, &registry);
        for firm in firms.iter() {
            // The root of the firm's one signature. The calls below are part of it.
            firm.require_auth();
            registry.allow_on(&firm, &asset, &0, &expires_at, &schedule);
        }
        let mut ids = Vec::new(&env);
        for bill in bills.iter() {
            let creditor = firms.get(bill.creditor).ok_or(Error::UnknownFirm)?;
            let debtor = firms.get(bill.debtor).ok_or(Error::UnknownFirm)?;
            let id = registry.propose(
                &creditor,
                &debtor,
                &asset,
                &bill.amount,
                &bill.due,
                &bill.doc_hash,
            );
            registry.accept(&id, &bill.amount, &bill.due);
            ids.push_back(id);
        }
        Ok(ids)
    }
}
