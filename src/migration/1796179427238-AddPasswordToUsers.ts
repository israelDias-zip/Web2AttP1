import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddPasswordToUsers1796179427238 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
      // Criar a coluna de senha na tabela de usuários
      await queryRunner.addColumn("users", new TableColumn({
        name: "password",
        type: "varchar",
        isNullable: false,
      }));

      // Por padrão a coluna vai para o final da tabela, então movo ela para depois do e-mail
      await queryRunner.query("ALTER TABLE users MODIFY COLUMN password VARCHAR(255) NOT NULL AFTER email");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
      await queryRunner.dropColumn("users", "password");
    }

}
