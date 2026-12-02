import express, {Request, Response} from 'express';
import * as yup from 'yup';
import { Not } from 'typeorm';
import { Situation } from '../entity/Situations';
import { AppDataSource } from '../data-source';
import { PaginationService } from '../services/paginationService';

const router = express.Router();

//Criar a lista
router.get("/situations", async(req: Request, res: Response) => {
  try {
    const situationRepository = AppDataSource.getRepository(Situation);

    //Receber o número de página 
    const page = Number(req.query.page) || 1;
    
    //Definir o número de itens por página
    const limit = Number(req.query.limit) || 10;

    //Resultado da paginação
    const result = await PaginationService.paginate(situationRepository, page, limit, {id: "ASC"});

    //Retornar a resposta com as situações e informações de paginação
    res.status(200).json(result);
    return;

  } catch (error) {
    res.status(500).json({
      message: "Erro ao listar situações!",
    });
    return;
  }
});

// Criar visualização de situações
router.get("/situations/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const situationRepository = AppDataSource.getRepository(Situation);
    //Tive que alterar para number pois o parseInt estava dando conflito com a minha versão do Express
     const situations = await situationRepository.findOneBy({id : Number(id)});

      if(!situations) {
        res.status(404).json({
          message: "Situação não encontrada!",
        });
        return;
      }

     res.status(200).json(situations);
     return;

  } catch (error) {
    res.status(500).json({
      message: "Erro ao visualizar situações!",
    });
    return;
  }
});

router.post("/situations", async (req: Request, res: Response) => {
  try {
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      nameSituation: yup.string()
        .required("O campo nome da situação é obrigatório!")
        .min(3, "O campo nome da situação deve ter no mínimo 3 caracteres!"),
    });

    await schema.validate(data, { abortEarly: false });

    const situationRepository = AppDataSource.getRepository(Situation);

    //Verificar se já existe uma situação com o mesmo nome
    const situationExists = await situationRepository.findOneBy({ nameSituation: data.nameSituation });

    if(situationExists) {
      res.status(400).json({
        message: "Já existe uma situação cadastrada com esse nome!",
      });
      return;
    }

    const situation = situationRepository.create({ nameSituation: data.nameSituation });
    await situationRepository.save(situation);

    res.status(201).json({
      message: "Situação criada com sucesso!",
      situation: situation,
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
      message: "Erro ao criar situação!",
    });
  }
});

// Atualizar situação
router.put("/situations/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      nameSituation: yup.string()
        .required("O campo nome da situação é obrigatório!")
        .min(3, "O campo nome da situação deve ter no mínimo 3 caracteres!"),
    });

    await schema.validate(data, { abortEarly: false });

    const situationRepository = AppDataSource.getRepository(Situation);
     const situations = await situationRepository.findOneBy({id : Number(id)});

      if(!situations) {
        res.status(404).json({
          message: "Situação não encontrada!",
        });
        return;
      }

     //Verificar se o nome já pertence a outra situação (ignorando a que está sendo editada)
     const situationExists = await situationRepository.findOneBy({
      nameSituation: data.nameSituation,
      id: Not(Number(id)),
     });

     if(situationExists) {
      res.status(400).json({
        message: "Já existe uma situação cadastrada com esse nome!",
      });
      return;
     }

     // Atualizar os dados da situação
     situationRepository.merge(situations, data);

     //salvar as alterações no banco de dados
     const updatedSituation = await situationRepository.save(situations);
     res.status(200).json({
      message: "Situação atualizada com sucesso!",
      situation: updatedSituation,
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
      message: "Erro ao atualizar situação!",
    });
    return;
  }
});

// Deletar situação
router.delete("/situations/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;

    const situationRepository = AppDataSource.getRepository(Situation);
     const situations = await situationRepository.findOneBy({id : Number(id)});

      if(!situations) {
        res.status(404).json({
          message: "Situação não encontrada!",
        });
        return;
      }

     // Remover os dados da situação 
     await situationRepository.remove(situations);
    
     res.status(200).json({
      message: "Situação removida com sucesso!",
    });
     
  } catch (error) {
    res.status(500).json({
      message: "Erro ao atualizar situação!",
    });
    return;
  }
});

export default router;
