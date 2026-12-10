process.env.NODE_ENV = "production";

export const storefrontBuild = await import("../build/server/index.js");
const { createRequestHandler } = await import("react-router");

export const renderStorefront = createRequestHandler(storefrontBuild, "production");
