import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
  registerDecorator,
  ValidationOptions,
} from 'class-validator';

function isNumberOrNumberArray(value: unknown): boolean {
  if (typeof value === 'number' && !Number.isNaN(value)) return true;
  if (Array.isArray(value)) {
    return value.length === 0 || value.every((v) => typeof v === 'number' && !Number.isNaN(v));
  }
  return false;
}

@ValidatorConstraint({ name: 'isNumberOrNumberArray', async: false })
export class IsNumberOrNumberArrayConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, _args: ValidationArguments): boolean {
    return isNumberOrNumberArray(value);
  }

  defaultMessage(args: ValidationArguments): string {
    return `${args.property} must be a number or an array of numbers`;
  }
}

export function IsNumberOrNumberArray(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNumberOrNumberArray',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: IsNumberOrNumberArrayConstraint,
    });
  };
}
