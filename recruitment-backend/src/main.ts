import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  process.env.TZ = process.env.TZ || 'Asia/Kolkata';

  const app = await NestFactory.create(AppModule);


  app.enableCors({
    origin: process.env.FRONTEND_URL,
    credentials: true,
  });

  const port = Number(process.env.PORT);
  await app.listen(port);
  console.log(`Recruitment Backend running on http://localhost:${port}`);
}
void bootstrap();