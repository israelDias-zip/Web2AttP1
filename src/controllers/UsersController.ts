import express, {Request, Response} from 'express';
import * as yup from 'yup';
import { Not } from 'typeorm';
import { verifyToken } from '../middlewares/authMiddleware';
import { User } from '../entity/Users';
import { Situation } from '../entity/Situations';
import { AppDataSource } from '../data-source';
import { PaginationService } from '../services/paginationService';

const router = express.Router();

//Criar a lista
//Rota restrita: só lista os usuários se o token for válido
router.get("/users", verifyToken, async(req: Request, res: Response) => {
  try {
    const userRepository = AppDataSource.getRepository(User);

    //Receber o número de página
    const page = Number(req.query.page) || 1;

    //Definir o número de itens por página
    const limit = Number(req.query.limit) || 10;

    //Resultado da paginação, trazendo a situação de cada usuário
    const result = await PaginationService.paginate(userRepository, page, limit, {id: "ASC"}, {situation: true});

    //Retornar a resposta com os usuários e informações de paginação
    res.status(200).json(result);
    return;

  } catch (error) {
    res.status(500).json({
      message: "Erro ao listar usuários!",
    });
    return;
  }
});

// Criar visualização de usuários
router.get("/users/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({
      where: {id : Number(id)},
      relations: {situation: true}
    });

    if(!user) {
      res.status(404).json({
        message: "Usuário não encontrado!",
      });
      return;
    }

    res.status(200).json(user);
    return;

  } catch (error) {
    res.status(500).json({
      message: "Erro ao visualizar usuário!",
    });
    return;
  }
});

// Criar usuário
//Rota restrita: cadastro feito por quem já está logado. O cadastro público fica em /new-user
router.post("/users", verifyToken, async (req: Request, res: Response) => {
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
      message: "Usuário criado com sucesso!",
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
      message: "Erro ao criar usuário!",
    });
  }
});

// Atualizar usuário
router.put("/users/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const data = req.body;

    //Validar os dados recebidos, os campos não enviados permanecem iguais
    const schema = yup.object({
      name: yup.string()
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!"),
      email: yup.string()
        .email("O campo e-mail deve ser um e-mail válido!"),
      situationId: yup.number()
        .typeError("O campo situação deve ser um número!")
        .integer("O campo situação deve ser um número inteiro!")
        .positive("O campo situação deve ser um número positivo!"),
    });

    await schema.validate(data, { abortEarly: false });

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOne({
      where: {id : Number(id)},
      relations: {situation: true}
    });

    if(!user) {
      res.status(404).json({
        message: "Usuário não encontrado!",
      });
      return;
    }

    //Se foi enviado um novo e-mail, verificar se ele não pertence a outro usuário
    if(data.email !== undefined) {
      const emailExists = await userRepository.findOneBy({
        email: data.email,
        id: Not(Number(id)),
      });

      if(emailExists) {
        res.status(400).json({
          message: "Este e-mail já está cadastrado!",
        });
        return;
      }
    }

    //Se foi enviada uma nova situação, verificar se ela existe
    if(data.situationId !== undefined) {
      const situationRepository = AppDataSource.getRepository(Situation);
      const situation = await situationRepository.findOneBy({id: Number(data.situationId)});

      if(!situation) {
        res.status(404).json({
          message: "Situação não encontrada!",
        });
        return;
      }
      user.situation = situation;
    }

    // Atualizar os dados do usuário
    //A senha não é alterada aqui, ela tem uma rota própria (/users-password/:id)
    userRepository.merge(user, { name: data.name, email: data.email });

    //salvar as alterações no banco de dados
    const updatedUser = await userRepository.save(user);
    res.status(200).json({
      message: "Usuário atualizado com sucesso!",
      user: updatedUser,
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
      message: "Erro ao atualizar usuário!",
    });
    return;
  }
});

// Alterar somente a senha do usuário
router.put("/users-password/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const data = req.body;

    //Validar a nova senha
    const schema = yup.object({
      password: yup.string()
        .required("O campo senha é obrigatório!")
        .min(6, "O campo senha deve ter no mínimo 6 caracteres!"),
    });

    await schema.validate(data, { abortEarly: false });

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({id : Number(id)});

    if(!user) {
      res.status(404).json({
        message: "Usuário não encontrado!",
      });
      return;
    }

    //A entidade criptografa a nova senha no save
    user.password = data.password;

    await userRepository.save(user);

    res.status(200).json({
      message: "Senha alterada com sucesso!",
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
      message: "Erro ao alterar a senha do usuário!",
    });
    return;
  }
});

// Deletar usuário
router.delete("/users/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;

    const userRepository = AppDataSource.getRepository(User);
    const user = await userRepository.findOneBy({id : Number(id)});

    if(!user) {
      res.status(404).json({
        message: "Usuário não encontrado!",
      });
      return;
    }

    // Remover os dados do usuário
    await userRepository.remove(user);

    res.status(200).json({
      message: "Usuário removido com sucesso!",
    });

  } catch (error) {
    res.status(500).json({
      message: "Erro ao remover usuário!",
    });
    return;
  }
});

export default router;
