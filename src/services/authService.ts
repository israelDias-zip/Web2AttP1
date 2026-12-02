import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import { AppDataSource } from "../data-source";
import { User } from "../entity/Users";

//Carregar as variáveis do .env para usar a chave do token
dotenv.config();

interface loginResult {
  id: number;
  name: string;
  email: string;
  token: string;
}

export class AuthService {
  private userRepository = AppDataSource.getRepository(User);

  /*
    Autentica o usuário pelo e-mail e senha
    Retorna os dados do usuário e o token gerado
    Lança um erro se o e-mail ou a senha estiverem errados
  */
  async login(email: string, password: string): Promise<loginResult> {

    //Buscar o usuário pelo e-mail
    const user = await this.userRepository.findOne({ where: { email: email } });

    //A mensagem é a mesma para e-mail e senha, assim não fica claro qual dos dois está errado
    if (!user) {
      throw new Error("Usuário ou senha inválidos!");
    }

    const passwordValid = await user.comparePassword(password);

    if (!passwordValid) {
      throw new Error("Usuário ou senha inválidos!");
    }

    //Gerar o token com o id do usuário, válido por 7 dias (em produção o ideal é bem menos)
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET as string, { expiresIn: "7d" });

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      token: token,
    };
  }
}
