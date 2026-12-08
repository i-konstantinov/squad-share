import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SelectMember } from './select-member';

describe('SelectMember', () => {
  let component: SelectMember;
  let fixture: ComponentFixture<SelectMember>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SelectMember],
    }).compileComponents();

    fixture = TestBed.createComponent(SelectMember);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
