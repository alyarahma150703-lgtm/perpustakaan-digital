type Base = { id: string; created_at: string; updated_at: string }
type Optional = string | null
export type Profile = Base & {
  full_name: string
  role: "admin" | "user"
  is_active: boolean
  avatar_url: Optional
}
export type Category = Base & { name: string; slug: string; description: Optional }
export type Book = Base & {
  open_edition?: { slug: string; pages: number; source: string } | null
  category_id: string
  book_code: string
  isbn: Optional
  title: string
  author: string
  publisher: Optional
  publication_year: number | null
  description: Optional
  cover_url: Optional
  total_stock: number
  available_stock: number
  is_active: boolean
  is_published: boolean
}
export type Member = Base & {
  member_number: string
  full_name: string
  email: Optional
  phone: Optional
  registered_at: string
  is_active: boolean
}
export type Loan = Base & {
  loan_code: string
  book_id: string
  member_id: string
  loan_date: string
  due_date: string
  return_date: Optional
  status: "borrowed" | "returned"
  notes: Optional
  created_by: string
  returned_by: Optional
}
export type DocumentRow = Base & {
  book_id: Optional
  title: string
  description: Optional
  drive_file_id: string
  mime_type: Optional
  file_size: number | null
  web_view_link: Optional
  thumbnail_url: Optional
  is_published: boolean
  last_synced_at: Optional
  created_by: string
}
export type Trend = {
  month: string
  titles: number
  members: number
  active: number
  late: number
  borrowed: number
  returned: number
}
export type Stats = {
  total: number
  available: number
  transactions: number
  trend: Trend[]
  popular: Array<{ id: string; title: string; cover_url: Optional; amount: number }>
  recent: Array<
    Pick<Loan, "loan_code" | "loan_date" | "due_date" | "return_date"> &
      Pick<Member, "full_name" | "member_number"> &
      Pick<Book, "title" | "cover_url">
  >
  composition: Array<{ name: string; value: number }>
}
type Table<R, I = never, U = Partial<I>> = { Row: R; Insert: I; Update: U; Relationships: [] }
type Rpc<Args, Returns = undefined> = { Args: Args; Returns: Returns }
type Fields<R> = Omit<R, keyof Base>
export type RequestRow = {
  id: string
  book_id: string
  title: string
  name: string
  number: string
  state: "pending" | "ready" | "cancelled" | "rejected"
  reason: Optional
  requested: string
}
export type Circulation = {
  member: Pick<Member, "full_name" | "member_number" | "registered_at" | "is_active"> | null
  requests: RequestRow[]
  loans: (Pick<Loan, "id" | "book_id" | "loan_code" | "loan_date" | "return_date" | "due_date"> & {
    title: string
  })[]
}
export type Database = {
  public: {
    Tables: {
      profiles: Table<Profile>
      categories: Table<Category, Fields<Category>>
      books: Table<
        Book,
        Omit<Fields<Book>, "available_stock">,
        Partial<Omit<Fields<Book>, "available_stock" | "total_stock">>
      >
      members: Table<Member, Omit<Fields<Member>, "member_number">>
      loans: Table<Loan>
      digital_documents: Table<DocumentRow>
    }
    Views: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
    Functions: {
      circulation: Rpc<{ p_action: string; p_id: string; p_reason: Optional }, string>
      read_circulation: Rpc<Record<never, never>, Circulation>
      create_loan: Rpc<
        { p_book: string; p_member: string; p_date: string; p_due: string; p_notes: Optional },
        string
      >
      return_loan: Rpc<{ p_id: string; p_date: string }>
      adjust_book_stock: Rpc<{ p_book: string; p_total: number }>
      get_dashboard_stats: Rpc<Record<never, never>, Stats>
    }
  }
}
