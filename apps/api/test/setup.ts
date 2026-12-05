process.env.NODE_ENV = "test";
process.env.DATABASE_URL ??=
  "postgresql://prswssp:prswssp@localhost:5432/prswssp_test?schema=public";
process.env.SWAGGER_ENABLED = "false";
