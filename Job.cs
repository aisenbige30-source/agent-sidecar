using System;
using System.Runtime.InteropServices;
public class Job {
 [DllImport("kernel32",CharSet=CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr a,string name);
 [DllImport("kernel32")] static extern bool SetInformationJobObject(IntPtr job,int kind,IntPtr data,int size);
 [DllImport("kernel32")] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr p);
 [DllImport("kernel32")] static extern bool DuplicateHandle(IntPtr src,IntPtr h,IntPtr dst,out IntPtr copy,uint access,bool inherit,uint options);
 [DllImport("kernel32",CharSet=CharSet.Unicode)] static extern IntPtr OpenJobObject(uint rights,bool inherit,string name);
 [DllImport("kernel32")] static extern bool TerminateJobObject(IntPtr job,uint code);
 public static bool Stop(string name) {
  var job=OpenJobObject(8,false,name);
  return job!=IntPtr.Zero && TerminateJobObject(job,1);
 }
 public static void Attach(int pid,string name) {
  var worker=System.Diagnostics.Process.GetProcessById(pid);
  var job=CreateJobObject(IntPtr.Zero,name);
  int size=IntPtr.Size==8?144:112;
  var mem=Marshal.AllocHGlobal(size);
  Marshal.Copy(new byte[size],0,mem,size);
  Marshal.WriteInt32(mem,16,0x2000);
  IntPtr owned;
  if(job==IntPtr.Zero || !SetInformationJobObject(job,9,mem,size) ||
    !DuplicateHandle(new IntPtr(-1),job,worker.Handle,out owned,0,false,2) ||
    !AssignProcessToJobObject(job,worker.Handle)) throw new Exception("Job setup failed");
 }
}