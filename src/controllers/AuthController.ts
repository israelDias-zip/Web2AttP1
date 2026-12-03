import express, {Request, Response} from 'express';
import * as yup from 'yup';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { AuthService } from '../services/authService';
import { verifyToken, AuthRequest } from '../middlewares/authMiddleware';
import { AppDataSource } from '../data-source';
import { User } from '../entity/Users';
import { Situation } from '../entity/Situations';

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

// Verificar se o token do usuário ainda é válido
// GET http://localhost:8080/validate-token
// Cabeçalho: Authorization: Bearer <token>
router.get("/validate-token", verifyToken, async (req: AuthRequest, res: Response) => {
  //Se chegou aqui o middleware já validou o token
  res.status(200).json({
    message: "Token válido!",
    userId: req.user?.id,
  });
});

// Cadastro de novo usuário pela tela de login (rota pública, não precisa de token)
// POST http://localhost:8080/new-user
// Corpo da requisição (JSON):
// {
//   "name": "Carlos",
//   "email": "carlos@email.com",
//   "password": "carlos123",
//   "situationId": 1
// }
router.post("/new-user", async (req: Request, res: Response) => {
  try {
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      name: yup.string()
        .required("O campo nome é obrigatório!")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!"),
      email: yup.string()
        .required("O campo e-mail é obrigatório!")
        .email("O campo e-mail deve ser um e-mail válido!"),
      password: yup.string()
        .required("O campo senha é obrigatório!")
        .min(6, "O campo senha deve ter no mínimo 6 caracteres!"),
      situationId: yup.number()
        .typeError("O campo situação deve ser um número!")
        .required("O campo situação é obrigatório!")
        .integer("O campo situação deve ser um número inteiro!")
        .positive("O campo situação deve ser um número positivo!"),
    });

    await schema.validate(data, { abortEarly: false });

    //Verificar se a situação informada existe
    const situationRepository = AppDataSource.getRepository(Situation);
    const situation = await situationRepository.findOneBy({id: Number(data.situationId)});

    if(!situation) {
      res.status(404).json({
        message: "Situação não encontrada!",
      });
      return;
    }

    const userRepository = AppDataSource.getRepository(User);

    //Verificar se o e-mail já está sendo usado por outro usuário
    const emailExists = await userRepository.findOneBy({ email: data.email });

    if(emailExists) {
      res.status(400).json({
        message: "Este e-mail já está cadastrado!",
      });
      return;
    }

    //A senha é criptografada pela própria entidade (hashPassword) antes de salvar
    const user = userRepository.create({
      name: data.name,
      email: data.email,
      password: data.password,
      situation: situation,
    });
    await userRepository.save(user);

    res.status(201).json({
      message: "Usuário cadastrado com sucesso!",
      user: user,
    });
  } catch (error) {
    //Retornar os erros de validação do yup
    if (error instanceof yup.ValidationError) {
      res.status(400).json({
        message: error.errors,
      });
      return;
    }

    console.log(error);
    res.status(500).json({
      message: "Erro ao cadastrar usuário!",
    });
  }
});

// Pedido de recuperação de senha
// POST http://localhost:8080/recover-password
// Corpo da requisição (JSON):
// {
//   "email": "israel@email.com",
//   "urlRecoverPassword": "http://localhost:3000/recover-password"
// }
// Gera uma chave única para o usuário e envia por e-mail o link para ele trocar a senha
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

    //Conexão com o servidor de e-mail (dados ficam no .env)
    const transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port: Number(process.env.EMAIL_PORT),
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    //Conteúdo do e-mail, em texto puro e em HTML
    const messageContent = {
      from: process.env.EMAIL_FROM,
      to: user.email,
      subject: "Recuperar senha",
      text: `Olá, ${user.name}!\n\n` +
        `Recebemos uma solicitação para alterar a sua senha.\n` +
        `Para cadastrar uma nova senha, acesse o link abaixo:\n\n${link}\n\n` +
        `Se você não pediu a alteração, pode ignorar este e-mail.\n\n` +
        `${process.env.APP_NAME}`,
      html: `Olá, ${user.name}!<br><br>` +
        `Recebemos uma solicitação para alterar a sua senha.<br>` +
        `Para cadastrar uma nova senha, clique no link abaixo ou copie e cole no navegador:<br><br>` +
        `<a href="${link}">${link}</a><br><br>` +
        `Se você não pediu a alteração, pode ignorar este e-mail.<br><br>` +
        `${process.env.APP_NAME}`,
    };

    try {
      await transporter.sendMail(messageContent);
    } catch (error) {
      console.log(error);
      res.status(500).json({
        message: `E-mail não enviado, tente novamente ou entre em contato pelo e-mail ${process.env.EMAIL_ADM}`,
      });
      return;
    }

    //O link não vai mais na resposta, só no e-mail do usuário
    res.status(200).json({
      message: "E-mail enviado, verifique sua caixa de entrada!",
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

// Validar a chave de recuperação de senha (usada quando o usuário abre o link do e-mail)
// POST http://localhost:8080/validate-recover-password
// Corpo da requisição (JSON):
// {
//   "email": "israel@email.com",
//   "recoverPassword": "chave recebida no e-mail"
// }
router.post("/validate-recover-password", async (req: Request, res: Response) => {
  try {
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      email: yup.string()
        .required("O campo e-mail é obrigatório!")
        .email("O campo e-mail deve ser um e-mail válido!"),
      recoverPassword: yup.string()
        .required("A chave de recuperação é obrigatória!"),
    });

    await schema.validate(data, { abortEarly: false });

    //A chave só é válida se pertencer a esse e-mail
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({
      email: data.email,
      recoverPassword: data.recoverPassword,
    });

    if(!user) {
      res.status(400).json({
        message: "A chave de recuperação de senha é inválida!",
      });
      return;
    }

    res.status(200).json({
      message: "A chave de recuperação de senha é válida!",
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
      message: "Erro ao validar a chave de recuperação de senha!",
    });
    return;
  }
});

// Cadastrar a nova senha usando a chave de recuperação
// PUT http://localhost:8080/update-password
// Corpo da requisição (JSON):
// {
//   "email": "israel@email.com",
//   "recoverPassword": "chave recebida no e-mail",
//   "password": "novaSenha123"
// }
router.put("/update-password", async (req: Request, res: Response) => {
  try {
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      email: yup.string()
        .required("O campo e-mail é obrigatório!")
        .email("O campo e-mail deve ser um e-mail válido!"),
      recoverPassword: yup.string()
        .required("A chave de recuperação é obrigatória!"),
      password: yup.string()
        .required("O campo senha é obrigatório!")
        .min(6, "O campo senha deve ter no mínimo 6 caracteres!"),
    });

    await schema.validate(data, { abortEarly: false });

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({
      email: data.email,
      recoverPassword: data.recoverPassword,
    });

    if(!user) {
      res.status(400).json({
        message: "A chave de recuperação de senha é inválida!",
      });
      return;
    }

    //Apagar a chave para que o mesmo link não possa ser usado de novo
    user.recoverPassword = null;

    //A entidade criptografa a nova senha no save
    user.password = data.password;

    await userRepository.save(user);

    res.status(200).json({
      message: "Senha atualizada com sucesso!",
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
      message: "Erro ao atualizar a senha!",
    });
    return;
  }
});

export default router;
