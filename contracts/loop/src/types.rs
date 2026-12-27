use soroban_sdk::{contracterror, contracttype, Address, BytesN};

/// Longest loop accepted by [`settle`](crate::LoopContract::settle).
pub const MAX_LOOP: u32 = 32;
/// Most invoices read by one call to [`invoices`](crate::LoopContract::invoices).
pub const MAX_PAGE: u32 = 50;

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Status {
    /// Issued by the creditor. It is not a debt until the debtor accepts it.
    Proposed = 0,
    /// Confirmed by both sides. The only status that can be netted or paid.
    Active = 1,
    /// Frozen by one of the two sides.
    Disputed = 2,
    /// Nothing left to pay.
    Closed = 3,
    /// Taken back by the creditor before it was accepted.
    Withdrawn = 4,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    pub creditor: Address,
    pub debtor: Address,
    /// Token contract the debt is denominated in. Different assets never net.
    pub asset: Address,
    /// Amount both sides agreed on. Never changes.
    pub amount: i128,
    /// Part of `amount` that is still owed.
    pub open: i128,
    /// Due date, unix seconds.
    pub due: u64,
    /// SHA-256 of the off-chain document. The document itself stays private.
    pub doc_hash: BytesN<32>,
    pub status: Status,
    /// When it last became Active: confirmed, or released after a dispute.
    pub since: u64,
    /// Who froze the invoice, while `status` is `Disputed`.
    pub disputed_by: Option<Address>,
}

/// The clearing days a firm agreed on. Netting is possible from `first` for
/// `length` seconds, and again every `every` seconds. `every` = 0 means once.
/// A firm has one permission per asset, so one calendar per asset.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Schedule {
    /// Start of the first clearing day, unix seconds.
    pub first: u64,
    pub every: u64,
    pub length: u64,
}

impl Schedule {
    /// No agreed days: netting is possible at any time.
    pub const ANY_TIME: Schedule = Schedule {
        first: 0,
        every: 0,
        length: u64::MAX,
    };
}

/// Standing permission of one firm to net its invoices in one asset.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Consent {
    /// How many seconds later than the receivable it gives up the cancelled
    /// payable may fall due. Zero means the firm never gives up earlier money
    /// for later money.
    pub max_shift: u64,
    /// The permission is void from this moment, unix seconds.
    pub expires_at: u64,
    /// Nobody can net this firm's invoices outside these days.
    pub schedule: Schedule,
    /// When the firm signed this permission.
    pub since: u64,
}

/// Running totals of one firm in one asset.
#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Position {
    pub receivable: i128,
    pub payable: i128,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    /// Keyed by invoice id. No entry is shared by all firms, so firms that act
    /// at the same moment never get in each other's way.
    Invoice(BytesN<32>),
    /// (firm, asset)
    Consent(Address, Address),
    /// (firm, asset)
    Position(Address, Address),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    InvoiceNotFound = 1,
    AmountNotPositive = 2,
    SelfInvoice = 3,
    /// The debtor signed an amount or date that differs from the invoice.
    TermsMismatch = 4,
    /// The invoice is not in the status this action needs.
    WrongStatus = 5,
    /// The caller is neither the creditor nor the debtor.
    NotAParty = 6,
    /// Only the side that froze the invoice can release it.
    NotTheDisputer = 7,
    AmountExceedsOpen = 8,
    /// Fewer than 2 or more than `MAX_LOOP` invoices, or an empty batch.
    BadLoopLength = 9,
    /// The creditor of one invoice is not the debtor of the next.
    LoopNotClosed = 10,
    AssetMismatch = 11,
    /// The same firm appears twice in one loop.
    RepeatedFirm = 12,
    /// A firm in the loop gave no permission, revoked it, or it expired.
    NoConsent = 13,
    /// A firm would swap an earlier receivable for a later payable than it allows.
    MaturityShift = 14,
    ConsentAlreadyExpired = 15,
    /// The same document with the same terms is already registered.
    DuplicateInvoice = 16,
    /// More than `MAX_PAGE` ids in one read.
    PageTooLong = 17,
    /// A firm in the loop agreed to another clearing day.
    NotClearingDay = 18,
    /// The days last no time, leave no time between them, are over already, or
    /// start after the permission ends.
    BadSchedule = 19,
    /// The invoice is not due, or its debtor's clearing day comes first.
    NotPaymentDay = 20,
}
