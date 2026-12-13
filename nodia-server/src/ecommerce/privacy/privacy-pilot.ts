import { Injectable } from '@nestjs/common';

// The isolated lab overrides this provider. No environment variable enables privacy writes.
@Injectable()
export class PrivacyPilot {
  readonly enabled: boolean = false;
}
