import { registerDecorator, ValidationOptions } from 'class-validator';

/**
 * Validates that an ISO date string represents a birth date at least `minAge` years in the
 * past. A birth date in the future (or too recent) fails the same numeric comparison, so this
 * also covers the "must be in the past" requirement without a separate decorator.
 */
export function MinimumAge(minAge: number, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string): void {
    registerDecorator({
      name: 'minimumAge',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown): boolean {
          if (typeof value !== 'string') return false;
          const birthDate = new Date(value);
          if (Number.isNaN(birthDate.getTime())) return false;

          const cutoff = new Date();
          cutoff.setFullYear(cutoff.getFullYear() - minAge);
          return birthDate <= cutoff;
        },
        defaultMessage(): string {
          return `Вік має бути не менше ${minAge} років`;
        },
      },
    });
  };
}
