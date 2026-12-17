export type CurrentUser = {
  id: string;
  email: string | null;
  role: string;
};

export class CurrentUserFactory {
  create(claims: any): CurrentUser {
    return {
      id: claims.sub,
      email: claims.email,
      role: claims.role,
    };
  }
}
