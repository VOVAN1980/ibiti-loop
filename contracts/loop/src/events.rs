use soroban_sdk::{contractevent, Address, BytesN, Vec};

use crate::Schedule;

#[contractevent]
pub struct Proposed {
    #[topic]
    pub creditor: Address,
    #[topic]
    pub debtor: Address,
    pub id: BytesN<32>,
    pub asset: Address,
    pub amount: i128,
    pub due: u64,
    pub doc_hash: BytesN<32>,
}

#[contractevent]
pub struct Accepted {
    #[topic]
    pub id: BytesN<32>,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub id: BytesN<32>,
}

#[contractevent]
pub struct Disputed {
    #[topic]
    pub id: BytesN<32>,
    pub by: Address,
}

#[contractevent]
pub struct DisputeLifted {
    #[topic]
    pub id: BytesN<32>,
}

#[contractevent]
pub struct ConsentSet {
    #[topic]
    pub firm: Address,
    #[topic]
    pub asset: Address,
    pub max_shift: u64,
    pub expires_at: u64,
    pub schedule: Schedule,
}

#[contractevent]
pub struct ConsentRevoked {
    #[topic]
    pub firm: Address,
    #[topic]
    pub asset: Address,
}

/// One loop was netted: every invoice in `ids` went down by `amount`.
#[contractevent]
pub struct Netted {
    #[topic]
    pub asset: Address,
    pub ids: Vec<BytesN<32>>,
    pub amount: i128,
}

/// Real money moved from the debtor to the creditor.
#[contractevent]
pub struct Paid {
    #[topic]
    pub id: BytesN<32>,
    pub amount: i128,
}

/// The creditor confirmed that part of the debt was settled elsewhere or forgiven.
#[contractevent]
pub struct WrittenOff {
    #[topic]
    pub id: BytesN<32>,
    pub amount: i128,
}
