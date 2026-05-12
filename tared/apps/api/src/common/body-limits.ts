import { INestApplication } from "@nestjs/common";

type NextFunction = () => void;
type RequestHandler = (request: unknown, response: unknown, next: NextFunction) => void;

interface ExpressBodyParser {
  json(options: { limit: string }): RequestHandler;
  urlencoded(options: { extended: boolean; limit: string }): RequestHandler;
}

const express = require("express") as ExpressBodyParser;

export const ALPHA_JSON_BODY_LIMIT = "16mb";

export function configureBodyLimits(app: INestApplication): void {
  app.use(express.json({ limit: ALPHA_JSON_BODY_LIMIT }));
  app.use(express.urlencoded({ extended: true, limit: "256kb" }));
}
