import { GUARDS_METADATA } from '@nestjs/common/constants';
import { UsersController } from './users.controller';

describe('UsersController discovery routes', () => {
  function getGuards(methodName: 'findAll' | 'findByPhone') {
    return Reflect.getMetadata(
      GUARDS_METADATA,
      UsersController.prototype[methodName],
    ) as unknown[] | undefined;
  }

  it('protects user directory discovery with JWT auth', () => {
    expect(getGuards('findAll')).toHaveLength(1);
  });

  it('protects phone lookup discovery with JWT auth', () => {
    expect(getGuards('findByPhone')).toHaveLength(1);
  });
});
