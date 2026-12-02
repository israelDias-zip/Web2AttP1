import express, {Request, Response} from 'express';

const router = express.Router();

// Rota de teste para o front-end verificar se a API está respondendo
router.get("/test-connection", (req: Request, res: Response) => {
  res.status(200).json({
    message: "Conexão com a API realizada com sucesso!",
  });
});

export default router;
