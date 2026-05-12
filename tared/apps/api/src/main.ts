import { Logger } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { AlphaValidationPipe } from "./common/alpha-validation.pipe";
import { configureBodyLimits } from "./common/body-limits";
import { applyHttpHardening, configureCors } from "./common/http-hardening";
import { validateEnv } from "./config/env.validation";

async function bootstrap(): Promise<void> {
  const env = validateEnv(process.env);
  const logger = new Logger("TaredBootstrap");
  const app = await NestFactory.create(AppModule, { bodyParser: false });

  configureBodyLimits(app);
  configureCors(app, env);
  applyHttpHardening(app, env);
  app.useGlobalPipes(new AlphaValidationPipe());
  app.setGlobalPrefix("v2");

  await app.listen(env.PORT);
  logger.log(`Tared API listening on port ${env.PORT} in ${env.NODE_ENV} mode`);
}

void bootstrap();
