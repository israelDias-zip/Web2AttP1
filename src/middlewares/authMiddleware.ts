import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';

dotenv.config();

//Requisição com o id do usuário que está logado (preenchido depois que o token é validado)
export interface AuthRequest extends Request {
  user?: { id: number };
}

/*
  Middleware que protege as rotas restritas
  Espera o token no cabeçalho: Authorization: Bearer <token>
  Se o token for válido, guarda o id do usuário em req.user e segue para a rota
  Se não, responde 401 e a rota não é executada
*/
export function verifyToken(req: AuthRequest, res: Response, next: NextFunction): void {

  //Pegar o cabeçalho de autorização
  const authHeader = req.headers.authorization;

  if(!authHeader) {
    res.status(401).json({
      message: "Acesso negado! É necessário enviar um token válido.",
    });
    return;
  }

  //O cabeçalho vem como "Bearer token", então separo pelo espaço
  const [scheme, token] = authHeader.split(" ");

  if(!token || scheme.toLowerCase() !== "bearer") {
    res.status(401).json({
      message: "Acesso negado! Token inválido.",
    });
    return;
  }

  try {
    //Se o token foi alterado ou já expirou, o verify lança um erro
    const decoded = jwt.verify(token, process.env.JWT_SECRET as string) as { id: number };

    //Deixar o id do usuário disponível para a rota
    req.user = { id: decoded.id };

    next();
  } catch (error) {
    res.status(401).json({
      message: "Acesso negado! Token inválido ou expirado.",
    });
    return;
  }
}
