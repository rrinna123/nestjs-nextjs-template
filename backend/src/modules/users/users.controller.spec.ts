import 'reflect-metadata';
import { ROLES_KEY } from '@modules/authorization/authorization.decorators.js';
import { UserRole } from './user.enums.js';
import { UsersController } from './users.controller.js';

describe('UsersController', () => {
  it.each(['findAll', 'invite', 'update'] as const)('%s доступен только администратору', (method) => {
    expect(Reflect.getMetadata(ROLES_KEY, UsersController.prototype[method])).toEqual([UserRole.Admin]);
  });
});
