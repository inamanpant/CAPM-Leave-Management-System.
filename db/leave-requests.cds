namespace hr;

using { cuid, managed } from '@sap/cds/common';
using { hr.Employees } from './employees';
using { hr.LeaveTypes } from './leave-types';

type LeaveStatus : String(10) enum {
    PENDING;
    APPROVED;
    REJECTED;
}

entity LeaveRequests : cuid, managed {

    employee      : Association to Employees not null;
    manager       : Association to Employees not null;
    leaveType     : Association to LeaveTypes not null;

    startDate     : Date not null;
    endDate       : Date not null;
    totalDays     : Integer not null;

    reason        : String(500) not null;

    status        : LeaveStatus default 'PENDING';

    managerRemark : String(500);
    actionDate    : Timestamp;
}