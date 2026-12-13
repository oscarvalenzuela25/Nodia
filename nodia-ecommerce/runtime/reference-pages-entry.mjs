import { createRequestHandler } from "react-router";
import * as storefrontBuild from "../build/server/index.js";
import { createReferencePagesWorker } from "./reference-pages-edge.mjs";

export default createReferencePagesWorker(createRequestHandler(storefrontBuild, "production"));
