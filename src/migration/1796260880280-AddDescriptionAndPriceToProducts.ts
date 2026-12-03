import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddDescriptionAndPriceToProducts1796260880280 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
      // As duas colunas começam aceitando nulo por causa dos produtos que já estão cadastrados
      await queryRunner.addColumns("products", [
        new TableColumn({
          name: "description",
          type: "longtext",
          isNullable: true,
        }),
        new TableColumn({
          name: "price",
          type: "decimal",
          precision: 10,
          scale: 2,
          isNullable: true,
        }),
      ]);

      // Produtos antigos ficam com a descrição igual ao nome e preço zerado, depois podem ser editados
      await queryRunner.query("UPDATE products SET description = name WHERE description IS NULL");
      await queryRunner.query("UPDATE products SET price = 0 WHERE price IS NULL");

      // Agora os campos passam a ser obrigatórios e ficam logo depois do slug
      await queryRunner.query("ALTER TABLE products MODIFY COLUMN description LONGTEXT NOT NULL AFTER slug");
      await queryRunner.query("ALTER TABLE products MODIFY COLUMN price DECIMAL(10,2) NOT NULL AFTER description");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
      await queryRunner.dropColumn("products", "price");
      await queryRunner.dropColumn("products", "description");
    }

}
