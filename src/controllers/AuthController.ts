import express, {Request, Response} from 'express';
import { AuthService } from '../services/authService';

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

export default router;
