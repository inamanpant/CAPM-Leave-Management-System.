namespace hr;

using { cuid, managed } from '@sap/cds/common';

@assert.unique: { code: [code] }
entity LeaveTypes : cuid, managed {

    code        : String(10) not null;
    name        : String(50) not null;
    description : String(255);
    annualQuota : Integer not null;
    isActive    : Boolean default true;
}