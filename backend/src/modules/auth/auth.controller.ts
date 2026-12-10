import { Request, Response } from 'express';
import { AuthService, LoginInput, RegistrationInput } from './auth.service';

export class AuthController {
  constructor(private readonly authService: AuthService) {}

  register = async (request: Request, response: Response): Promise<void> => {
    const input: RegistrationInput = request.body;
    const user = await this.authService.register(input);

    response.status(201).json(user);
  };

  login = async (request: Request, response: Response): Promise<void> => {
    const input: LoginInput = request.body;
    const result = await this.authService.login(input);

    response.status(200).json(result);
  };
}
