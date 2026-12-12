# SQL DDL de Nodia DB

El módulo lee definiciones SQL y genera texto SQL a partir del modelo del editor. Los IDs de importación se asignan dentro de cada resultado. La operación de anexar los reconcilia con el documento de destino. El límite de entrada es de 2 MiB y el lector devuelve línea y columna cuando rechaza la sintaxis o una referencia inválida.

## Cobertura por motor

| Motor | Declaraciones y propiedades comprobadas |
| --- | --- |
| PostgreSQL | Tablas e índices por columnas, FK con varias columnas, identidad, arrays, enums, tipos compuestos, dominios, checks y comentarios. Las referencias a tipos declarados usan identificadores delimitados al exportar. [CREATE TABLE](https://www.postgresql.org/docs/current/sql-createtable.html) |
| MySQL y MariaDB | Claves e índices estándar, tipos ENUM y SET, tamaños, UNSIGNED, AUTO_INCREMENT, comentarios y acciones referenciales de InnoDB. Las opciones físicas de tablas e índices se avisan si se omiten. [MySQL foreign keys](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html) · [MariaDB AUTO_INCREMENT](https://mariadb.com/docs/server/reference/data-types/auto_increment) |
| SQLite | Tipos declarados o afinidad implícita, claves foráneas dentro de CREATE TABLE, índices, INTEGER PRIMARY KEY AUTOINCREMENT y tablas STRICT y WITHOUT ROWID. [CREATE TABLE](https://www.sqlite.org/lang_createtable.html) · [AUTOINCREMENT](https://www.sqlite.org/autoinc.html) |
| SQL Server | Identificadores entre corchetes, separaciones GO, claves con varias columnas, IDENTITY con semilla y paso y tipos con MAX. La agrupación física CLUSTERED se avisa al omitirla. [CREATE TABLE](https://learn.microsoft.com/en-us/sql/t-sql/statements/create-table-transact-sql?view=sql-server-ver17) |
| Oracle | Identificadores ordinarios y delimitados, tipos compuestos OBJECT, claves con varias columnas, comentarios e identidad GENERATED. Las acciones de FK del dialecto se emiten únicamente en ON DELETE. [Constraints](https://docs.oracle.com/en/database/oracle/oracle-database/26/sqlrf/constraint.html) |

El modelo preserva el orden de las columnas en PK y FK, los nombres de restricciones cuando se declaran, los valores cero y las cadenas vacías explícitas. El exportador usa la consulta del editor para producir vistas. Si el dialecto de destino admite vistas materializadas, conserva esa propiedad. En los demás motores avisa cuando emite una vista ordinaria.

## Advertencias y límites del modelo

- Una FK hacia una tabla ausente o ambigua se omite con un aviso. Una FK que apunta a una columna inexistente dentro de una tabla presente devuelve un error. Una referencia sin columnas explícitas usa la PK del destino en los dialectos que admiten esa sintaxis.
- Los índices con filtros, expresiones, columnas incluidas u opciones físicas fuera del modelo se omiten. Esto evita convertir un índice único parcial en una restricción que alcance todas las filas.
- Las sentencias de datos, vistas SQL arbitrarias y construcciones físicas o procedurales fuera de la gramática se avisan al omitirlas. Las vistas se crean en el editor y salen de su representación por columnas, uniones y condiciones. Los cambios de DDL vigentes para el importador se limitan a definiciones y a ALTER TABLE ADD donde el dialecto lo admite.
- La exportación a otro motor recoge las conversiones de tipos del modelo y avisa sobre propiedades sin equivalente. Las sentencias que usan un esquema explícito requieren que ese esquema exista en la base de destino.
- El navegador procesa texto y devuelve un resultado revisable. La ejecución queda a cargo de quien use el archivo exportado.

Los tests cubren ida y vuelta de los fixtures del laboratorio en los seis motores y los casos independientes de orden de claves, literales, errores y pérdidas. La prueba de SQLite ejecuta sólo el SQL generado desde su fixture sintético en una base en memoria.
