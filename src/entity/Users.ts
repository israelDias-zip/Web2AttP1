import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn, BeforeInsert, BeforeUpdate } from "typeorm";
import { Situation } from "./Situations";
import bcrypt from "bcryptjs";

@Entity('users')
export class User {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column()
  name!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  password!: string;

  @Column({ type: 'varchar', nullable: true, unique: true })
  recoverPassword!: string | null;

  @ManyToOne(() => Situation, (situation) => situation.users)
  @JoinColumn({ name: 'situationId' })
  situation!: Situation;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  createdAt!: Date;

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP', onUpdate: 'CURRENT_TIMESTAMP' })
  updatedAt!: Date;

  //Criptografa a senha automaticamente antes de cadastrar ou atualizar o usuário
  @BeforeInsert()
  @BeforeUpdate()
  async hashPassword(): Promise<void> {
    //Se a senha já é um hash do bcrypt (começa com $2a$, $2b$...) ela não é criptografada de novo.
    //Sem isso, qualquer save do usuário (ex: trocar o nome) criptografaria o hash e o login pararia de funcionar
    if (this.password && !/^\$2[aby]\$\d{2}\$/.test(this.password)) {
      this.password = await bcrypt.hash(this.password, 10);
    }
  }

  //Compara a senha digitada com a senha criptografada salva no banco
  async comparePassword(password: string): Promise<boolean> {
    return bcrypt.compare(password, this.password);
  }
}