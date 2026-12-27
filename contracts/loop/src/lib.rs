#![no_std]
//! # IBITI Loop
//!
//! Firms often owe each other in a circle: A owes B, B owes C, C owes A. The
//! smallest debt of the circle can be taken off every invoice in it. Everyone
//! owes less, nobody's net balance changes and no money moves.
//!
//! The contract is a register of invoices confirmed by both sides, plus one
//! operation, [`settle`](LoopContract::settle), that anyone may call. The
//! caller only names the invoices. The contract itself checks the loop and
//! computes the amount, so no solver can take off a wrong one.
//!
//! There is no owner, no upgrade path, no fee, and the contract never holds
//! tokens.

mod events;
mod types;

#[cfg(test)]
mod test;

pub use types::*;

use soroban_sdk::{contract, contractimpl, token, xdr::ToXdr, Address, BytesN, Env, Vec};

#[contract]
pub struct LoopContract;

#[contractimpl]
impl LoopContract {
    // ---- Invoices ---------------------------------------------------------

    /// The creditor issues an invoice. It has no effect until the debtor
    /// accepts it.
    ///
    /// Returns the invoice id: SHA-256 of all six arguments. It does not depend
    /// on other invoices, so any number of firms can issue at the same time,
    /// and one document cannot be registered twice with the same terms.
    pub fn propose(
        env: Env,
        creditor: Address,
        debtor: Address,
        asset: Address,
        amount: i128,
        due: u64,
        doc_hash: BytesN<32>,
    ) -> Result<BytesN<32>, Error> {
        creditor.require_auth();
        if amount <= 0 {
            return Err(Error::AmountNotPositive);
        }
        if creditor == debtor {
            return Err(Error::SelfInvoice);
        }
        let terms = (&creditor, &debtor, &asset, amount, due, &doc_hash).to_xdr(&env);
        let id: BytesN<32> = env.crypto().sha256(&terms).into();
        if env
            .storage()
            .persistent()
            .has(&DataKey::Invoice(id.clone()))
        {
            return Err(Error::DuplicateInvoice);
        }
        extend_instance(&env);
        save_invoice(
            &env,
            &id,
            &Invoice {
                creditor: creditor.clone(),
                debtor: debtor.clone(),
                asset: asset.clone(),
                amount,
                open: amount,
                due,
                doc_hash: doc_hash.clone(),
                status: Status::Proposed,
                since: env.ledger().timestamp(),
                disputed_by: None,
            },
        );
        events::Proposed {
            creditor,
            debtor,
            id: id.clone(),
            asset,
            amount,
            due,
            doc_hash,
        }
        .publish(&env);
        Ok(id)
    }

    /// The debtor confirms the debt. `amount` and `due` are repeated here so
    /// that the debtor's signature covers the numbers, not just an id.
    pub fn accept(env: Env, id: BytesN<32>, amount: i128, due: u64) -> Result<(), Error> {
        let mut inv = load_invoice(&env, &id)?;
        inv.debtor.require_auth();
        require_status(&inv, Status::Proposed)?;
        if inv.amount != amount || inv.due != due {
            return Err(Error::TermsMismatch);
        }
        inv.status = Status::Active;
        inv.since = env.ledger().timestamp();
        save_invoice(&env, &id, &inv);
        shift_positions(&env, &inv, inv.open);
        events::Accepted { id }.publish(&env);
        Ok(())
    }

    /// The creditor takes back an invoice that was not accepted yet.
    pub fn withdraw(env: Env, id: BytesN<32>) -> Result<(), Error> {
        let mut inv = load_invoice(&env, &id)?;
        inv.creditor.require_auth();
        require_status(&inv, Status::Proposed)?;
        inv.status = Status::Withdrawn;
        save_invoice(&env, &id, &inv);
        events::Withdrawn { id }.publish(&env);
        Ok(())
    }

    /// Either side freezes the invoice. The debt stays, but it can be neither
    /// netted nor paid until the same side lifts the dispute.
    pub fn dispute(env: Env, id: BytesN<32>, by: Address) -> Result<(), Error> {
        by.require_auth();
        let mut inv = load_invoice(&env, &id)?;
        if by != inv.creditor && by != inv.debtor {
            return Err(Error::NotAParty);
        }
        require_status(&inv, Status::Active)?;
        inv.status = Status::Disputed;
        inv.disputed_by = Some(by.clone());
        save_invoice(&env, &id, &inv);
        events::Disputed { id, by }.publish(&env);
        Ok(())
    }

    /// The side that froze the invoice releases it.
    pub fn lift_dispute(env: Env, id: BytesN<32>, by: Address) -> Result<(), Error> {
        by.require_auth();
        let mut inv = load_invoice(&env, &id)?;
        require_status(&inv, Status::Disputed)?;
        if inv.disputed_by != Some(by) {
            return Err(Error::NotTheDisputer);
        }
        inv.status = Status::Active;
        inv.since = env.ledger().timestamp();
        inv.disputed_by = None;
        save_invoice(&env, &id, &inv);
        events::DisputeLifted { id }.publish(&env);
        Ok(())
    }

    /// The creditor lowers the debt without a token transfer, for example
    /// after a bank payment.
    pub fn write_off(env: Env, id: BytesN<32>, amount: i128) -> Result<(), Error> {
        let mut inv = load_invoice(&env, &id)?;
        inv.creditor.require_auth();
        reduce(&env, &id, &mut inv, amount)?;
        events::WrittenOff { id, amount }.publish(&env);
        Ok(())
    }

    /// The debtor pays what is left, in the asset of the invoice, straight to
    /// the creditor.
    pub fn pay(env: Env, id: BytesN<32>, amount: i128) -> Result<(), Error> {
        let mut inv = load_invoice(&env, &id)?;
        inv.debtor.require_auth();
        reduce(&env, &id, &mut inv, amount)?;
        token::TokenClient::new(&env, &inv.asset).transfer(&inv.debtor, &inv.creditor, &amount);
        events::Paid { id, amount }.publish(&env);
        Ok(())
    }

    /// Pays what is left of invoices, out of money their debtors set aside for
    /// it. All or nothing, in the given order. Anyone may call it: the money
    /// can only go from the debtor to the creditor of a debt both confirmed.
    ///
    /// A debtor agrees beforehand with `approve` on the token, naming this
    /// contract and a limit. Nothing is taken before the invoice is due and one
    /// whole clearing day of the debtor has passed, with the invoice and the
    /// permission in place. So every debt first has its chance to go away in a
    /// loop. An invoice due after the last clearing day is never collected.
    /// `revoke` stops this too.
    pub fn collect(env: Env, ids: Vec<BytesN<32>>) -> Result<(), Error> {
        if ids.is_empty() {
            return Err(Error::BadLoopLength);
        }
        let now = env.ledger().timestamp();
        for id in ids.iter() {
            let mut inv = load_invoice(&env, &id)?;
            let consent = valid_consent(&env, now, &inv.debtor, &inv.asset)?;
            let days = consent.schedule;
            let in_place = consent.since.max(inv.since);
            let ready = last_day_ended(&days, now)
                .is_some_and(|end| inv.due <= end && in_place <= end - days.length);
            if !ready || is_clearing_day(&days, now) {
                return Err(Error::NotPaymentDay);
            }
            let amount = inv.open;
            reduce(&env, &id, &mut inv, amount)?;
            token::TokenClient::new(&env, &inv.asset).transfer_from(
                &env.current_contract_address(),
                &inv.debtor,
                &inv.creditor,
                &amount,
            );
            events::Paid { id, amount }.publish(&env);
        }
        Ok(())
    }

    // ---- Permission -------------------------------------------------------

    /// A firm allows its invoices in `asset` to be netted until `expires_at`,
    /// at any time. Calling it again, or `allow_on`, replaces the earlier
    /// permission.
    pub fn allow(
        env: Env,
        firm: Address,
        asset: Address,
        max_shift: u64,
        expires_at: u64,
    ) -> Result<(), Error> {
        set_consent(&env, firm, asset, max_shift, expires_at, Schedule::ANY_TIME)
    }

    /// The same permission, but only for the agreed clearing days. On any other
    /// day nobody can net this firm's invoices, whoever asks.
    pub fn allow_on(
        env: Env,
        firm: Address,
        asset: Address,
        max_shift: u64,
        expires_at: u64,
        schedule: Schedule,
    ) -> Result<(), Error> {
        let Schedule {
            first,
            every,
            length,
        } = schedule;
        let over = every == 0 && first.saturating_add(length) <= env.ledger().timestamp();
        if length == 0 || (every != 0 && length >= every) || over || first >= expires_at {
            return Err(Error::BadSchedule);
        }
        set_consent(&env, firm, asset, max_shift, expires_at, schedule)
    }

    /// A firm takes its permission back. Works immediately.
    pub fn revoke(env: Env, firm: Address, asset: Address) {
        firm.require_auth();
        env.storage()
            .persistent()
            .remove(&DataKey::Consent(firm.clone(), asset.clone()));
        events::ConsentRevoked { firm, asset }.publish(&env);
    }

    // ---- Netting ----------------------------------------------------------

    /// Nets one loop of invoices and returns the amount taken off each.
    ///
    /// `ids` must be ordered so that the creditor of every invoice is the
    /// debtor of the next one, and the last closes on the first. Anyone may
    /// call it: the firms agreed beforehand through `allow` or `allow_on`.
    /// So a program can do it on the agreed day, and it needs no rights.
    pub fn settle(env: Env, ids: Vec<BytesN<32>>) -> Result<i128, Error> {
        net_loop(&env, &ids)
    }

    /// Nets several loops in one transaction, in order. If one loop is not
    /// valid, nothing happens at all. Returns the amount of each loop.
    pub fn settle_batch(env: Env, loops: Vec<Vec<BytesN<32>>>) -> Result<Vec<i128>, Error> {
        if loops.is_empty() {
            return Err(Error::BadLoopLength);
        }
        let mut amounts = Vec::new(&env);
        for ids in loops.iter() {
            amounts.push_back(net_loop(&env, &ids)?);
        }
        Ok(amounts)
    }

    // ---- Views ------------------------------------------------------------

    pub fn invoice(env: Env, id: BytesN<32>) -> Result<Invoice, Error> {
        load_invoice(&env, &id)
    }

    /// Several invoices at once, in the order of `ids`, at most `MAX_PAGE`.
    /// Ids are found in the `proposed` events.
    pub fn invoices(env: Env, ids: Vec<BytesN<32>>) -> Result<Vec<Invoice>, Error> {
        if ids.len() > MAX_PAGE {
            return Err(Error::PageTooLong);
        }
        let mut page = Vec::new(&env);
        for id in ids.iter() {
            page.push_back(load_invoice(&env, &id)?);
        }
        Ok(page)
    }

    pub fn position(env: Env, firm: Address, asset: Address) -> Position {
        load_position(&env, &DataKey::Position(firm, asset))
    }

    pub fn consent(env: Env, firm: Address, asset: Address) -> Option<Consent> {
        env.storage()
            .persistent()
            .get(&DataKey::Consent(firm, asset))
    }
}

/// Checks a loop completely, then takes its smallest open amount off every
/// invoice in it.
///
/// Every firm in the loop loses exactly the same amount of receivable and of
/// payable, so its net position cannot change.
fn net_loop(env: &Env, ids: &Vec<BytesN<32>>) -> Result<i128, Error> {
    let n = ids.len();
    if !(2..=MAX_LOOP).contains(&n) {
        return Err(Error::BadLoopLength);
    }
    let mut invoices: Vec<Invoice> = Vec::new(env);
    let mut firms: Vec<Address> = Vec::new(env);
    let mut amount = i128::MAX;
    for id in ids.iter() {
        let inv = load_invoice(env, &id)?;
        require_status(&inv, Status::Active)?;
        // Distinct debtors also mean distinct invoices, so none is used twice.
        if firms.contains(&inv.debtor) {
            return Err(Error::RepeatedFirm);
        }
        firms.push_back(inv.debtor.clone());
        amount = amount.min(inv.open);
        invoices.push_back(inv);
    }

    let now = env.ledger().timestamp();
    let asset = invoices.get_unchecked(0).asset;
    for i in 0..n {
        let receivable = invoices.get_unchecked(i);
        let payable = invoices.get_unchecked((i + 1) % n);
        if receivable.creditor != payable.debtor {
            return Err(Error::LoopNotClosed);
        }
        if receivable.asset != asset {
            return Err(Error::AssetMismatch);
        }
        check_consent(env, now, &receivable, &payable)?;
    }

    for (id, mut inv) in ids.iter().zip(invoices.iter()) {
        reduce(env, &id, &mut inv, amount)?;
    }
    events::Netted {
        asset,
        ids: ids.clone(),
        amount,
    }
    .publish(env);
    Ok(amount)
}

fn set_consent(
    env: &Env,
    firm: Address,
    asset: Address,
    max_shift: u64,
    expires_at: u64,
    schedule: Schedule,
) -> Result<(), Error> {
    firm.require_auth();
    if expires_at <= env.ledger().timestamp() {
        return Err(Error::ConsentAlreadyExpired);
    }
    let key = DataKey::Consent(firm.clone(), asset.clone());
    env.storage().persistent().set(
        &key,
        &Consent {
            max_shift,
            expires_at,
            schedule: schedule.clone(),
            since: env.ledger().timestamp(),
        },
    );
    extend(env, &key);
    events::ConsentSet {
        firm,
        asset,
        max_shift,
        expires_at,
        schedule,
    }
    .publish(env);
    Ok(())
}

fn valid_consent(env: &Env, now: u64, firm: &Address, asset: &Address) -> Result<Consent, Error> {
    let key = DataKey::Consent(firm.clone(), asset.clone());
    let consent: Consent = env
        .storage()
        .persistent()
        .get(&key)
        .ok_or(Error::NoConsent)?;
    if consent.expires_at <= now {
        return Err(Error::NoConsent);
    }
    Ok(consent)
}

/// When the latest clearing day that is over ended. Without agreed days there
/// is none.
fn last_day_ended(schedule: &Schedule, now: u64) -> Option<u64> {
    let first_end = schedule.first.checked_add(schedule.length)?;
    let passed = now.checked_sub(first_end)?;
    match schedule.every {
        0 => Some(first_end),
        every => Some(now - passed % every),
    }
}

/// Is `now` inside one of the clearing days?
fn is_clearing_day(schedule: &Schedule, now: u64) -> bool {
    let Some(mut passed) = now.checked_sub(schedule.first) else {
        return false;
    };
    if schedule.every != 0 {
        passed %= schedule.every;
    }
    passed < schedule.length
}

/// The firm in the middle gives up `receivable` and is freed from `payable`.
/// It must have agreed, today must be one of its days, and the payable must not fall due later than the
/// receivable by more than the firm allows. A date in the past counts as now,
/// so everything already due nets without any shift.
fn check_consent(
    env: &Env,
    now: u64,
    receivable: &Invoice,
    payable: &Invoice,
) -> Result<(), Error> {
    let consent = valid_consent(env, now, &payable.debtor, &payable.asset)?;
    if !is_clearing_day(&consent.schedule, now) {
        return Err(Error::NotClearingDay);
    }
    let gives_up = receivable.due.max(now);
    let is_freed_from = payable.due.max(now);
    if is_freed_from > gives_up.saturating_add(consent.max_shift) {
        return Err(Error::MaturityShift);
    }
    Ok(())
}

/// Lowers the open amount of an active invoice and both sides' totals.
fn reduce(env: &Env, id: &BytesN<32>, inv: &mut Invoice, amount: i128) -> Result<(), Error> {
    require_status(inv, Status::Active)?;
    if amount <= 0 {
        return Err(Error::AmountNotPositive);
    }
    if amount > inv.open {
        return Err(Error::AmountExceedsOpen);
    }
    inv.open -= amount;
    if inv.open == 0 {
        inv.status = Status::Closed;
    }
    save_invoice(env, id, inv);
    shift_positions(env, inv, -amount);
    Ok(())
}

fn shift_positions(env: &Env, inv: &Invoice, delta: i128) {
    let creditor = DataKey::Position(inv.creditor.clone(), inv.asset.clone());
    let mut position = load_position(env, &creditor);
    position.receivable += delta;
    env.storage().persistent().set(&creditor, &position);
    extend(env, &creditor);

    let debtor = DataKey::Position(inv.debtor.clone(), inv.asset.clone());
    let mut position = load_position(env, &debtor);
    position.payable += delta;
    env.storage().persistent().set(&debtor, &position);
    extend(env, &debtor);
}

fn require_status(inv: &Invoice, status: Status) -> Result<(), Error> {
    if inv.status == status {
        Ok(())
    } else {
        Err(Error::WrongStatus)
    }
}

fn load_position(env: &Env, key: &DataKey) -> Position {
    env.storage().persistent().get(key).unwrap_or_default()
}

fn load_invoice(env: &Env, id: &BytesN<32>) -> Result<Invoice, Error> {
    env.storage()
        .persistent()
        .get(&DataKey::Invoice(id.clone()))
        .ok_or(Error::InvoiceNotFound)
}

fn save_invoice(env: &Env, id: &BytesN<32>, inv: &Invoice) {
    let key = DataKey::Invoice(id.clone());
    env.storage().persistent().set(&key, inv);
    extend(env, &key);
}

/// Keeps an entry alive for as long as the network allows.
fn extend(env: &Env, key: &DataKey) {
    let max = env.storage().max_ttl();
    env.storage().persistent().extend_ttl(key, max / 2, max);
}

fn extend_instance(env: &Env) {
    let max = env.storage().max_ttl();
    env.storage().instance().extend_ttl(max / 2, max);
}
