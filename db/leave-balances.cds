namespace hr;

using { cuid, managed } from '@sap/cds/common';
using { hr.Employees } from './employees';
using { hr.LeaveTypes } from './leave-types';

@assert.unique: {
    employeeLeaveYear: [employee, leaveType, year]
}
entity LeaveBalances : cuid, managed {

    employee      : Association to Employees not null;
    leaveType     : Association to LeaveTypes not null;

    year          : Integer not null;
    allocatedDays : Integer default 0;
    usedDays      : Integer default 0;

    availableDays : Integer = allocatedDays - usedDays;
}