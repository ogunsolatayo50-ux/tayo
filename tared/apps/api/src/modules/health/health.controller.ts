import { Controller, Get } from "@nestjs/common";

export interface HealthResponse {
  status: "ok";
  version: "tared-alpha";
  time: string;
}

@Controller("health")
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return {
      status: "ok",
      version: "tared-alpha",
      time: new Date().toISOString()
    };
  }
}
