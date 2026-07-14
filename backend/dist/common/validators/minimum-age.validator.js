"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MinimumAge = MinimumAge;
const class_validator_1 = require("class-validator");
function MinimumAge(minAge, validationOptions) {
    return function (object, propertyName) {
        (0, class_validator_1.registerDecorator)({
            name: 'minimumAge',
            target: object.constructor,
            propertyName,
            options: validationOptions,
            validator: {
                validate(value) {
                    if (typeof value !== 'string')
                        return false;
                    const birthDate = new Date(value);
                    if (Number.isNaN(birthDate.getTime()))
                        return false;
                    const cutoff = new Date();
                    cutoff.setFullYear(cutoff.getFullYear() - minAge);
                    return birthDate <= cutoff;
                },
                defaultMessage() {
                    return `Вік має бути не менше ${minAge} років`;
                },
            },
        });
    };
}
//# sourceMappingURL=minimum-age.validator.js.map