import { MigrationInterface, QueryRunner, TableColumn, TableIndex } from "typeorm";

export class AddSlugToProducts1796179424904 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
      // Criar a coluna slug, primeiro aceitando nulo por causa dos produtos que já estão cadastrados
      await queryRunner.addColumn("products", new TableColumn({
        name: "slug",
        type: "varchar",
        isNullable: true,
      }));

      // Produtos antigos recebem um slug provisório usando o id, assim nenhum fica repetido
      await queryRunner.query("UPDATE products SET slug = CONCAT('produto-', id) WHERE slug IS NULL");

      // Agora o campo passa a ser obrigatório e fica logo depois do nome
      await queryRunner.query("ALTER TABLE products MODIFY COLUMN slug VARCHAR(255) NOT NULL AFTER name");

      // Slug não pode se repetir
      await queryRunner.createIndex("products", new TableIndex({
        name: "IDX_PRODUCTS_SLUG",
        columnNames: ["slug"],
        isUnique: true,
      }));
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
      await queryRunner.dropIndex("products", "IDX_PRODUCTS_SLUG");
      await queryRunner.dropColumn("products", "slug");
    }

}
