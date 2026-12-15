import StorageOutlined from "@mui/icons-material/StorageOutlined";
import { getDialect, type DialectId } from "../../modules/editor/domain/dialects";
import mariaDb from "./assets/mariadb.svg?inline";
import sqlServer from "./assets/microsoftsqlserver.svg?inline";
import mySql from "./assets/mysql.svg?inline";
import postgreSql from "./assets/postgresql.svg?inline";
import sqlite from "./assets/sqlite.svg?inline";
import { BrandImage } from "./styles";

const engines: Partial<Record<DialectId, string>> = {
  mariadb: mariaDb,
  mysql: mySql,
  postgresql: postgreSql,
  sqlite,
  transactsql: sqlServer,
};

export default function DatabaseEngineIcon({ database, size = 26 }: { database: string; size?: number }) {
  const source = engines[getDialect(database).id];
  if (!source) {
    return <StorageOutlined aria-hidden sx={{ fontSize: size, flexShrink: 0 }} />;
  }
  return <BrandImage src={source} width={size} height={size} alt="" />;
}
