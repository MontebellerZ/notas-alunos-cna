BEGIN TRY

BEGIN TRAN;

-- CreateSchema
IF NOT EXISTS (SELECT * FROM sys.schemas WHERE name = N'dbo') EXEC sp_executesql N'CREATE SCHEMA [dbo];';

-- CreateTable
CREATE TABLE [dbo].[Usuario] (
    [id] INT NOT NULL IDENTITY(1,1),
    [email] NVARCHAR(1000) NOT NULL,
    [nome] NVARCHAR(1000),
    [foto] NVARCHAR(max),
    [senha] NVARCHAR(1000),
    [admin] BIT NOT NULL CONSTRAINT [Usuario_admin_df] DEFAULT 0,
    CONSTRAINT [Usuario_pkey] PRIMARY KEY CLUSTERED ([id]),
    CONSTRAINT [Usuario_email_key] UNIQUE NONCLUSTERED ([email])
);

-- CreateTable
CREATE TABLE [dbo].[Turma] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nome] NVARCHAR(1000) NOT NULL,
    [sala] NVARCHAR(1000),
    [situacao] NVARCHAR(1000),
    [inicio] NVARCHAR(1000),
    [fim] NVARCHAR(1000),
    [aulas_json] NVARCHAR(max) NOT NULL CONSTRAINT [Turma_aulas_json_df] DEFAULT '[]',
    [usuarioId] INT NOT NULL,
    [ativo] BIT NOT NULL CONSTRAINT [Turma_ativo_df] DEFAULT 1,
    CONSTRAINT [Turma_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[TurmaAluno] (
    [turmaId] INT NOT NULL,
    [alunoId] INT NOT NULL,
    [ativo] BIT NOT NULL CONSTRAINT [TurmaAluno_ativo_df] DEFAULT 1,
    CONSTRAINT [TurmaAluno_pkey] PRIMARY KEY CLUSTERED ([turmaId],[alunoId])
);

-- CreateTable
CREATE TABLE [dbo].[Aluno] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nome] NVARCHAR(1000) NOT NULL,
    [idade] INT,
    [ativo] BIT NOT NULL CONSTRAINT [Aluno_ativo_df] DEFAULT 1,
    CONSTRAINT [Aluno_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Atividade] (
    [id] INT NOT NULL IDENTITY(1,1),
    [capitulo] NVARCHAR(1000) NOT NULL,
    [peso] FLOAT(53),
    [valorTotal] FLOAT(53) NOT NULL CONSTRAINT [Atividade_valorTotal_df] DEFAULT 10,
    [turmaId] INT NOT NULL,
    [ativo] BIT NOT NULL CONSTRAINT [Atividade_ativo_df] DEFAULT 1,
    CONSTRAINT [Atividade_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[AtividadeItem] (
    [id] INT NOT NULL IDENTITY(1,1),
    [nome] NVARCHAR(1000) NOT NULL,
    [peso] FLOAT(53) NOT NULL CONSTRAINT [AtividadeItem_peso_df] DEFAULT 1,
    [atividadeId] INT NOT NULL,
    [ativo] BIT NOT NULL CONSTRAINT [AtividadeItem_ativo_df] DEFAULT 1,
    CONSTRAINT [AtividadeItem_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[Nota] (
    [id] INT NOT NULL IDENTITY(1,1),
    [valor] FLOAT(53),
    [alunoId] INT NOT NULL,
    [atividadeId] INT NOT NULL,
    [ativo] BIT NOT NULL CONSTRAINT [Nota_ativo_df] DEFAULT 1,
    CONSTRAINT [Nota_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- CreateTable
CREATE TABLE [dbo].[NotaItem] (
    [id] INT NOT NULL IDENTITY(1,1),
    [valor] FLOAT(53),
    [notaId] INT NOT NULL,
    [atividadeItemId] INT NOT NULL,
    [ativo] BIT NOT NULL CONSTRAINT [NotaItem_ativo_df] DEFAULT 1,
    CONSTRAINT [NotaItem_pkey] PRIMARY KEY CLUSTERED ([id])
);

-- AddForeignKey
ALTER TABLE [dbo].[Turma] ADD CONSTRAINT [Turma_usuarioId_fkey] FOREIGN KEY ([usuarioId]) REFERENCES [dbo].[Usuario]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[TurmaAluno] ADD CONSTRAINT [TurmaAluno_turmaId_fkey] FOREIGN KEY ([turmaId]) REFERENCES [dbo].[Turma]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[TurmaAluno] ADD CONSTRAINT [TurmaAluno_alunoId_fkey] FOREIGN KEY ([alunoId]) REFERENCES [dbo].[Aluno]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Atividade] ADD CONSTRAINT [Atividade_turmaId_fkey] FOREIGN KEY ([turmaId]) REFERENCES [dbo].[Turma]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[AtividadeItem] ADD CONSTRAINT [AtividadeItem_atividadeId_fkey] FOREIGN KEY ([atividadeId]) REFERENCES [dbo].[Atividade]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Nota] ADD CONSTRAINT [Nota_alunoId_fkey] FOREIGN KEY ([alunoId]) REFERENCES [dbo].[Aluno]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[Nota] ADD CONSTRAINT [Nota_atividadeId_fkey] FOREIGN KEY ([atividadeId]) REFERENCES [dbo].[Atividade]([id]) ON DELETE NO ACTION ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE [dbo].[NotaItem] ADD CONSTRAINT [NotaItem_notaId_fkey] FOREIGN KEY ([notaId]) REFERENCES [dbo].[Nota]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE [dbo].[NotaItem] ADD CONSTRAINT [NotaItem_atividadeItemId_fkey] FOREIGN KEY ([atividadeItemId]) REFERENCES [dbo].[AtividadeItem]([id]) ON DELETE NO ACTION ON UPDATE NO ACTION;

COMMIT TRAN;

END TRY
BEGIN CATCH

IF @@TRANCOUNT > 0
BEGIN
    ROLLBACK TRAN;
END;
THROW

END CATCH

Done in 2.16s.
