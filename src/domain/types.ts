export type Lang = 'fr' | 'en'
export type Role = 'user' | 'shop' | 'support' | 'moderator' | 'admin'
export type SaleMode = 'fixed' | 'auction'
export type Condition = 'new' | 'like_new' | 'good' | 'fair'
export type ListingStatus =
  | 'draft' | 'review' | 'published' | 'reserved' | 'sold' | 'rejected' | 'expired' | 'withdrawn'

export type CategoryId =
  | 'phones' | 'electronics' | 'appliances' | 'furniture' | 'clothing' | 'accessories'
  | 'vehicles' | 'parts' | 'kids' | 'sport' | 'media' | 'tools' | 'other'

export interface FieldDef { key: string; fr: string; en: string }

export interface Category {
  id: CategoryId
  fr: string
  en: string
  fields: FieldDef[]
  photos: number
  needsImei?: boolean
  needsInvoice?: boolean
  needsPapers?: boolean
}

export interface Bid { id: string; userId: string; amount: number; at: number }

export type AuctionStatus = 'open' | 'awaiting_balance' | 'sold' | 'no_winner'

export interface AuctionPenalty {
  userId: string
  depositKept: number
  sellerShare: number
  platformShare: number
  refund: number
  at: number
}

export interface Auction {
  endsAt: number
  startPrice: number
  status: AuctionStatus
  winnerId?: string
  balanceDueAt?: number
  deposits: Record<string, number>
  bids: Bid[]
  penalties: AuctionPenalty[]
}

export interface Listing {
  id: string
  sellerId: string
  categoryId: CategoryId
  title: string
  description: string
  condition: Condition
  mode: SaleMode
  price: number // prix ferme, ou prix de départ pour une enchère
  city: string
  district: string
  status: ListingStatus
  attributes: Record<string, string>
  photos: string[] // graines d'illustration ou URL d'objets (prototype)
  hasVideo: boolean
  imei?: string
  hasInvoice: boolean
  hasPapers: boolean
  boostUntil?: number
  createdAt: number
  views: number
  auction?: Auction
  reports: number
}

export interface Verification { momo: boolean; identity: boolean }

export interface User {
  id: string
  name: string
  email: string
  phone: string
  district: string
  role: Role
  verified: Verification
  shopId?: string
  sales: number
  purchases: number
  rating: number
  ratingCount: number
  disputes: number
  sanctionUntil?: number
  freeMonthUsed: boolean
  demoLabel?: string
}

export interface Shop {
  id: string
  ownerId: string
  name: string
  slug: string
  description: string
  plan?: 'monthly' | 'annual' | 'free_month'
  startsAt?: number
  endsAt?: number
}

export type OrderStatus =
  | 'paid' | 'chat_open' | 'meeting_set' | 'handover_confirmed' | 'released'
  | 'closed' | 'cancelled' | 'refunded' | 'disputed'

export interface Message { id: string; fromId: string; text: string; at: number; blocked?: boolean }

export type DisputeDecision = 'refund' | 'pay_seller' | 'split'

export interface Dispute {
  id: string
  openedBy: string
  reason: string
  openedAt: number
  status: 'open' | 'evidence' | 'review' | 'decided'
  decision?: DisputeDecision
  note?: string
  decidedAt?: number
}

export interface Review { stars: number; comment: string; at: number }

export interface Order {
  id: string
  listingId: string
  buyerId: string
  sellerId: string
  amount: number
  shop: boolean // commission boutique (5 %) si vrai
  status: OrderStatus
  paidAt: number
  code: string
  meeting?: { place: string; at: number }
  sellerClaimedAt?: number
  confirmedAt?: number
  releasedAt?: number
  closedAt?: number
  refundedAt?: number
  releaseReason?: 'code' | 'auto' | 'dispute'
  messages: Message[]
  review?: Review
  dispute?: Dispute
  proof?: boolean
}

export type Account = string // 'buyer:ID' | 'escrow' | 'seller:ID' | 'platform' | 'aggregator_fees'

export interface LedgerEntry {
  id: string
  at: number
  orderId?: string
  from: Account
  to: Account
  amount: number
  memo: string
}

export interface Report { id: string; listingId: string; byUserId: string; reason: string; at: number; handled: boolean }

export interface Notice { id: string; userId: string; text: string; at: number; read: boolean }

export interface Settings { lang: Lang; economy: boolean; classicNav: boolean; reducedMotion: boolean }
