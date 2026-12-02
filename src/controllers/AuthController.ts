import express, {Request, Response} from 'express';
import * as yup from 'yup';
import crypto from 'crypto';
import { AuthService } from '../services/authService';
import { AppDataSource } from '../data-source';
import { User } from '../entity/Users';

const router = express.Router();

// Login do usuário
// POST http://localhost:8080/
// Corpo da requisição (JSON):
// {
//   "email": "israel@email.com",
//   "password": "israel123"
// }
router.post("/", async (req: Request, res: Response) => {
  try {
    //Pegar o e-mail e a senha enviados no corpo da requisição
    const { email, password } = req.body;

    if(!email || !password) {
      res.status(400).json({
        message: "E-mail e senha são obrigatórios!",
      });
      return;
    }

    //Validar as credenciais e gerar o token
    const authService = new AuthService();
    const user = await authService.login(email, password);

    res.status(200).json({
      message: "Login realizado com sucesso!",
      user: user,
    });

  } catch (error: any) {
    //Erro de login é 401 (não autorizado) e não 500
    res.status(401).json({
      message: error.message || "Erro ao realizar login!",
    });
    return;
  }
});

// Pedido de recuperação de senha
// POST http://localhost:8080/recover-password
// Corpo da requisição (JSON):
// {
//   "email": "israel@email.com",
//   "urlRecoverPassword": "http://localhost:3000/recover-password"
// }
// Gera uma chave única para o usuário e devolve o link para ele trocar a senha
router.post("/recover-password", async (req: Request, res: Response) => {
  try {
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      email: yup.string()
        .required("O campo e-mail é obrigatório!")
        .email("O campo e-mail deve ser um e-mail válido!"),
      urlRecoverPassword: yup.string()
        .required("O campo URL de recuperação é obrigatório!"),
    });

    await schema.validate(data, { abortEarly: false });

    //Buscar o usuário pelo e-mail
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({ email: data.email });

    if(!user) {
      res.status(404).json({
        message: "Usuário não encontrado!",
      });
      return;
    }

    //Gerar uma chave aleatória de 64 caracteres (32 bytes em hexadecimal)
    user.recoverPassword = crypto.randomBytes(32).toString("hex");

    await userRepository.save(user);

    //Montar o link que o usuário vai usar para cadastrar a nova senha
    const link = `${data.urlRecoverPassword}?email=${encodeURIComponent(user.email)}&key=${user.recoverPassword}`;

    res.status(200).json({
      message: "Link para recuperar a senha gerado com sucesso!",
      urlRecoverPassword: link,
    });

  } catch (error) {
    //Retornar os erros de validação do yup
    if (error instanceof yup.ValidationError) {
      res.status(400).json({
        message: error.errors,
      });
      return;
    }

    res.status(500).json({
      message: "Erro ao gerar o link de recuperação de senha!",
    });
    return;
  }
});

export default router;
