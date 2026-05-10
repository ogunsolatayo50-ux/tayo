import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: true,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: false,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.setGlobalPrefix('api/v1', {
    exclude: ['/', 'health'],
  });

  const port = process.env.PORT || 3001;
  await app.listen(port);
  console.log(`Babble API running on port ${port}`);
  console.log(`  Health:  http://localhost:${port}/health`);
  console.log(`  API:     http://localhost:${port}/api/v1/*`);
}

bootstrap();
