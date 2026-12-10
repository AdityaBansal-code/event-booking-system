import { Request, Response } from 'express';
import { AuthService, RegistrationInput } from './auth.service';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (request: Request, response: Response): Promise<void> => {
    const input: RegistrationInput = request.body;
    const user = await this.authService.register(input);

    response.status(201).json(user);
  };
}
