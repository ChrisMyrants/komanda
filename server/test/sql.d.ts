/** With "?raw", Vite gives the content of a file as text. */
declare module "*.sql?raw" {
  const sql: string;
  export default sql;
}
