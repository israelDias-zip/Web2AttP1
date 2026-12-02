import { MigrationInterface, QueryRunner, TableColumn } from "typeorm";

export class AddRecoverPasswordToUsers1796181894952 implements MigrationInterface {

    public async up(queryRunner: QueryRunner): Promise<void> {
      // Chave usada para recuperar a senha. Fica nula até o usuário pedir a recuperação
      await queryRunner.addColumn("users", new TableColumn({
        name: "recoverPassword",
        type: "varchar",
        isNullable: true,
        isUnique: true,
      }));

      // Deixar a coluna logo depois da senha
      await queryRunner.query("ALTER TABLE users MODIFY COLUMN recoverPassword VARCHAR(255) NULL AFTER password");
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
      await queryRunner.dropColumn("users", "recoverPassword");
    }

}
