import { BadRequestException, Injectable, PipeTransform } from "@nestjs/common";

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_BODY_DEPTH = 24;

@Injectable()
export class AlphaValidationPipe implements PipeTransform {
  transform(value: unknown): unknown {
    validateJsonValue(value, 0);
    return value;
  }
}

function validateJsonValue(value: unknown, depth: number): void {
  if (value === null || value === undefined) {
    return;
  }

  if (depth > MAX_BODY_DEPTH) {
    throw new BadRequestException("Request body is too deeply nested");
  }

  if (Array.isArray(value)) {
    value.forEach((item) => validateJsonValue(item, depth + 1));
    return;
  }

  if (typeof value !== "object") {
    return;
  }

  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (UNSAFE_KEYS.has(key)) {
      throw new BadRequestException("Request body contains an unsafe key");
    }

    validateJsonValue((value as Record<string, unknown>)[key], depth + 1);
  }
}
