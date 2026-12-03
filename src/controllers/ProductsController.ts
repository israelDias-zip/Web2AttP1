import express, {Request, Response} from 'express';
import * as yup from 'yup';
import slugify from 'slugify';
import { Not } from 'typeorm';
import { Product } from '../entity/Products';
import { ProductSituation } from '../entity/ProductSituations';
import { ProductCategory } from '../entity/ProductCategories';
import { AppDataSource } from '../data-source';
import { PaginationService } from '../services/paginationService';

const router = express.Router();

//Criar a lista
router.get("/products", async(req: Request, res: Response) => {
  try {
    const productRepository = AppDataSource.getRepository(Product);

    //Receber o número de página
    const page = Number(req.query.page) || 1;

    //Definir o número de itens por página
    const limit = Number(req.query.limit) || 10;

    //Resultado da paginação, trazendo a situação e a categoria de cada produto
    const result = await PaginationService.paginate(productRepository, page, limit, {id: "ASC"}, {productSituation: true, productCategory: true});

    //Retornar a resposta com os produtos e informações de paginação
    res.status(200).json(result);
    return;

  } catch (error) {
    res.status(500).json({
      message: "Erro ao listar produtos!",
    });
    return;
  }
});

// Criar visualização de produtos
router.get("/products/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const productRepository = AppDataSource.getRepository(Product);
    const product = await productRepository.findOne({
      where: {id : Number(id)},
      relations: {productSituation: true, productCategory: true}
    });

    if(!product) {
      res.status(404).json({
        message: "Produto não encontrado!",
      });
      return;
    }

    res.status(200).json(product);
    return;

  } catch (error) {
    res.status(500).json({
      message: "Erro ao visualizar produto!",
    });
    return;
  }
});

// Criar produto
router.post("/products", async (req: Request, res: Response) => {
  try {
    const data = req.body;

    //Validar os dados recebidos
    const schema = yup.object({
      name: yup.string()
        .required("O campo nome é obrigatório!")
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!")
        .max(255, "O campo nome deve ter no máximo 255 caracteres!"),
      //Se o slug não for enviado ele é gerado a partir do nome
      slug: yup.string()
        .min(3, "O campo slug deve ter no mínimo 3 caracteres!")
        .max(255, "O campo slug deve ter no máximo 255 caracteres!"),
      description: yup.string()
        .required("O campo descrição é obrigatório!")
        .min(3, "O campo descrição deve ter no mínimo 3 caracteres!"),
      price: yup.number()
        .typeError("O campo preço deve ser um número!")
        .required("O campo preço é obrigatório!")
        .min(0, "O campo preço não pode ser negativo!")
        .max(99999999.99, "O campo preço deve ser no máximo 99999999.99!"),
      productSituationId: yup.number()
        .typeError("O campo situação do produto deve ser um número!")
        .required("O campo situação do produto é obrigatório!")
        .integer("O campo situação do produto deve ser um número inteiro!")
        .positive("O campo situação do produto deve ser um número positivo!"),
      productCategoryId: yup.number()
        .typeError("O campo categoria do produto deve ser um número!")
        .required("O campo categoria do produto é obrigatório!")
        .integer("O campo categoria do produto deve ser um número inteiro!")
        .positive("O campo categoria do produto deve ser um número positivo!"),
    });

    await schema.validate(data, { abortEarly: false });

    //Verificar se a situação do produto informada existe
    const productSituationRepository = AppDataSource.getRepository(ProductSituation);
    const productSituation = await productSituationRepository.findOneBy({id: Number(data.productSituationId)});

    if(!productSituation) {
      res.status(404).json({
        message: "Situação de produto não encontrada!",
      });
      return;
    }

    //Verificar se a categoria do produto informada existe
    const productCategoryRepository = AppDataSource.getRepository(ProductCategory);
    const productCategory = await productCategoryRepository.findOneBy({id: Number(data.productCategoryId)});

    if(!productCategory) {
      res.status(404).json({
        message: "Categoria de produto não encontrada!",
      });
      return;
    }

    //Gerar o slug em minúsculo e sem acentos/espaços (ex: "Clean Code" -> "clean-code")
    const slug = slugify(data.slug ?? data.name, { lower: true, strict: true });

    const productRepository = AppDataSource.getRepository(Product);

    //Verificar se já existe produto com esse slug
    const slugExists = await productRepository.findOneBy({ slug: slug });

    if(slugExists) {
      res.status(400).json({
        message: "Já existe um produto cadastrado com esse slug!",
      });
      return;
    }

    const product = productRepository.create({
      name: data.name,
      slug: slug,
      description: data.description,
      //Arredonda para 2 casas, que é o que a coluna guarda
      price: Number(Number(data.price).toFixed(2)),
      productSituation: productSituation,
      productCategory: productCategory,
    });
    await productRepository.save(product);

    res.status(201).json({
      message: "Produto criado com sucesso!",
      product: product,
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
      message: "Erro ao criar produto!",
    });
  }
});

// Atualizar produto
router.put("/products/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;
    const data = req.body;

    //Validar os dados recebidos, os campos não enviados permanecem iguais
    const schema = yup.object({
      name: yup.string()
        .min(3, "O campo nome deve ter no mínimo 3 caracteres!")
        .max(255, "O campo nome deve ter no máximo 255 caracteres!"),
      slug: yup.string()
        .min(3, "O campo slug deve ter no mínimo 3 caracteres!")
        .max(255, "O campo slug deve ter no máximo 255 caracteres!"),
      description: yup.string()
        .min(3, "O campo descrição deve ter no mínimo 3 caracteres!"),
      price: yup.number()
        .typeError("O campo preço deve ser um número!")
        .min(0, "O campo preço não pode ser negativo!")
        .max(99999999.99, "O campo preço deve ser no máximo 99999999.99!"),
      productSituationId: yup.number()
        .typeError("O campo situação do produto deve ser um número!")
        .integer("O campo situação do produto deve ser um número inteiro!")
        .positive("O campo situação do produto deve ser um número positivo!"),
      productCategoryId: yup.number()
        .typeError("O campo categoria do produto deve ser um número!")
        .integer("O campo categoria do produto deve ser um número inteiro!")
        .positive("O campo categoria do produto deve ser um número positivo!"),
    });

    await schema.validate(data, { abortEarly: false });

    const productRepository = AppDataSource.getRepository(Product);
    const product = await productRepository.findOne({
      where: {id : Number(id)},
      relations: {productSituation: true, productCategory: true}
    });

    if(!product) {
      res.status(404).json({
        message: "Produto não encontrado!",
      });
      return;
    }

    //Se foi enviado um novo slug, verificar se ele não pertence a outro produto
    if(data.slug !== undefined) {
      const slug = slugify(data.slug, { lower: true, strict: true });

      const slugExists = await productRepository.findOneBy({
        slug: slug,
        id: Not(Number(id)),
      });

      if(slugExists) {
        res.status(400).json({
          message: "Já existe um produto cadastrado com esse slug!",
        });
        return;
      }
      product.slug = slug;
    }

    //Se foi enviada uma nova situação, verificar se ela existe
    if(data.productSituationId !== undefined) {
      const productSituationRepository = AppDataSource.getRepository(ProductSituation);
      const productSituation = await productSituationRepository.findOneBy({id: Number(data.productSituationId)});

      if(!productSituation) {
        res.status(404).json({
          message: "Situação de produto não encontrada!",
        });
        return;
      }
      product.productSituation = productSituation;
    }

    //Se foi enviada uma nova categoria, verificar se ela existe
    if(data.productCategoryId !== undefined) {
      const productCategoryRepository = AppDataSource.getRepository(ProductCategory);
      const productCategory = await productCategoryRepository.findOneBy({id: Number(data.productCategoryId)});

      if(!productCategory) {
        res.status(404).json({
          message: "Categoria de produto não encontrada!",
        });
        return;
      }
      product.productCategory = productCategory;
    }

    // Atualizar os dados do produto
    productRepository.merge(product, { name: data.name, description: data.description });

    if(data.price !== undefined) {
      product.price = Number(Number(data.price).toFixed(2));
    }

    //salvar as alterações no banco de dados
    const updatedProduct = await productRepository.save(product);
    res.status(200).json({
      message: "Produto atualizado com sucesso!",
      product: updatedProduct,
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
      message: "Erro ao atualizar produto!",
    });
    return;
  }
});

// Deletar produto
router.delete("/products/:id", async(req: Request, res: Response) => {
  try {

    const { id } = req.params;

    const productRepository = AppDataSource.getRepository(Product);
    const product = await productRepository.findOneBy({id : Number(id)});

    if(!product) {
      res.status(404).json({
        message: "Produto não encontrado!",
      });
      return;
    }

    // Remover os dados do produto
    await productRepository.remove(product);

    res.status(200).json({
      message: "Produto removido com sucesso!",
    });

  } catch (error) {
    res.status(500).json({
      message: "Erro ao remover produto!",
    });
    return;
  }
});

export default router;
