export class AdminProfileHttpError extends Error {
  constructor(
    readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "AdminProfileHttpError";
  }
}

export class AdminProfileAlreadyExistsError extends Error {
  constructor() {
    super("An admin profile already exists for this account");
    this.name = "AdminProfileAlreadyExistsError";
  }
}
