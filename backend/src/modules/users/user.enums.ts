export enum UserRole {
  Admin = 'admin',
  User = 'user',
}

export enum UserStatus {
  /** Email ещё не подтверждён или приглашение не принято. */
  Pending = 'pending',
  Active = 'active',
  Blocked = 'blocked',
}
