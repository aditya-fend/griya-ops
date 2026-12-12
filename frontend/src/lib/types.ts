export type Role = "staff" | "manager" | "admin";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  created_at: string;
  deleted_at: string | null;
};

export type RoomStatus = "available" | "occupied" | "cleaning";

export type Room = {
  id: string;
  room_number: string;
  type: string;
  rate_per_night: string;
  status: RoomStatus;
  iot_device_id: string | null;
};

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "checked_in"
  | "checked_out"
  | "cancelled"
  | "no_show";

export type Reservation = {
  id: string;
  guest_name: string;
  guest_phone: string;
  room_id: string;
  check_in: string;
  check_out: string;
  status: ReservationStatus;
  created_by: string;
};

export type FolioCharge = {
  id: string;
  category: "room" | "fnb" | "laundry";
  description: string;
  amount: string;
  created_by: string;
  created_at: string;
  voided_at: string | null;
  voided_by: string | null;
  void_reason: string | null;
};

export type Folio = {
  id: string;
  reservation_id: string;
  guest_name: string;
  room_id: string;
  room_number: string;
  reservation_status: ReservationStatus;
  subtotal: string;
  service_charge_amount: string;
  pb1_amount: string;
  total: string;
  status: "open" | "settled";
  updated_at: string;
};

export type FolioDetail = Folio & { charges: FolioCharge[] };

export type LoginResponse = { user: User };
