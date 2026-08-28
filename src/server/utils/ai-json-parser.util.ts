import { CommonJsonParser } from './common-json-parser.util.js';

export class AIJsonParser {
  public static parse<T = any>(text: any, options?: { contextName?: string }): T {
    return CommonJsonParser.parse<T>(text, options);
  }
}
