namespace hr;

using { cuid, managed } from '@sap/cds/common';

@assert.unique: { employeeCode: [employeeCode] }
entity Employees : cuid, managed {

    employeeCode : String(20) not null;
    firstName    : String(50) not null;
    lastName     : String(50);
    email        : String(100);
    department   : String(50);
    designation  : String(100);
    isActive     : Boolean default true;

    manager      : Association to Employees;
}