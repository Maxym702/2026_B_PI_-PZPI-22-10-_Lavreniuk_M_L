import { ValidationOptions } from 'class-validator';
export declare function MinimumAge(minAge: number, validationOptions?: ValidationOptions): (object: object, propertyName: string) => void;
